const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { query, get, run } = require('../database/db');

function generateShareCode(length = 8) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

router.use(authenticateToken);

// 获取授权列表
router.get('/', authorizeRoles(['family', 'medical']), async (req, res) => {
  try {
    const { elder_id, is_active, limit = 50, offset = 0 } = req.query;
    
    let sql = `
      SELECT hrs.*, 
             e.name as elder_name, e.age, e.gender,
             u.name as family_name
      FROM health_record_sharing hrs
      LEFT JOIN elders e ON hrs.elder_id = e.id
      LEFT JOIN users u ON hrs.family_id = u.id
      WHERE 1=1
    `;
    let params = [];

    if (req.user.role === 'family') {
      sql += ' AND hrs.family_id = ?';
      params.push(req.user.id);
    }

    if (elder_id) {
      sql += ' AND hrs.elder_id = ?';
      params.push(parseInt(elder_id));
    }

    if (is_active !== undefined) {
      sql += ' AND hrs.is_active = ?';
      params.push(parseInt(is_active));
    }

    sql += ' ORDER BY hrs.created_at DESC';
    sql += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const shares = await query(sql, params);

    const sharesWithJson = shares.map(s => ({
      ...s,
      access_scope: s.access_scope ? JSON.parse(s.access_scope) : []
    }));

    let countSql = `
      SELECT COUNT(*) as total FROM health_record_sharing WHERE 1=1
    `;
    let countParams = [];

    if (req.user.role === 'family') {
      countSql += ' AND family_id = ?';
      countParams.push(req.user.id);
    }
    if (elder_id) {
      countSql += ' AND elder_id = ?';
      countParams.push(parseInt(elder_id));
    }
    if (is_active !== undefined) {
      countSql += ' AND is_active = ?';
      countParams.push(parseInt(is_active));
    }

    const countResult = await get(countSql, countParams);

    res.json({
      success: true,
      data: {
        items: sharesWithJson,
        total: countResult.total,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('获取授权列表错误:', error);
    res.status(500).json({
      success: false,
      message: '获取授权列表失败',
      error: error.message
    });
  }
});

// 创建健康档案共享授权
router.post('/', authorizeRoles(['family']), async (req, res) => {
  try {
    const {
      elder_id,
      share_type,
      recipient_name,
      recipient_id,
      recipient_contact,
      share_purpose,
      access_scope,
      start_date,
      end_date,
      is_permanent
    } = req.body;

    if (!elder_id || !share_type || !recipient_name || !access_scope || !access_scope.length) {
      return res.status(400).json({
        success: false,
        message: '请填写必填项：老人ID、授权类型、接收方名称、访问范围'
      });
    }

    const elder = await get(
      'SELECT * FROM elders WHERE id = ? AND family_id = ?',
      [parseInt(elder_id), req.user.id]
    );

    if (!elder) {
      return res.status(403).json({
        success: false,
        message: '无权限操作该老人的数据'
      });
    }

    let shareCode;
    let isCodeUnique = false;
    let attempts = 0;

    while (!isCodeUnique && attempts < 10) {
      shareCode = generateShareCode();
      const existing = await get(
        'SELECT * FROM health_record_sharing WHERE share_code = ?',
        [shareCode]
      );
      isCodeUnique = !existing;
      attempts++;
    }

    if (!isCodeUnique) {
      return res.status(500).json({
        success: false,
        message: '生成分享码失败，请重试'
      });
    }

    const today = new Date().toISOString().split('T')[0];

    const result = await run(`
      INSERT INTO health_record_sharing (
        elder_id, family_id, share_type, recipient_name, recipient_id,
        recipient_contact, share_purpose, access_scope, start_date,
        end_date, is_permanent, is_active, share_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `, [
      parseInt(elder_id),
      req.user.id,
      share_type,
      recipient_name,
      recipient_id || null,
      recipient_contact || null,
      share_purpose || null,
      JSON.stringify(access_scope),
      start_date || today,
      is_permanent ? null : (end_date || null),
      is_permanent ? 1 : 0,
      shareCode
    ]);

    res.status(201).json({
      success: true,
      message: '健康档案共享授权已创建',
      data: {
        id: result.lastID,
        share_code: shareCode
      }
    });
  } catch (error) {
    console.error('创建共享授权错误:', error);
    res.status(500).json({
      success: false,
      message: '创建共享授权失败',
      error: error.message
    });
  }
});

// 通过分享码获取健康档案
router.get('/view/:share_code', authorizeRoles(['medical', 'caregiver']), async (req, res) => {
  try {
    const { share_code } = req.params;

    const sharing = await get(`
      SELECT hrs.*, 
             e.name as elder_name, e.age, e.gender, e.health_status, 
             e.medical_history, e.dietary_restrictions,
             u.name as family_name, u.phone as family_phone
      FROM health_record_sharing hrs
      LEFT JOIN elders e ON hrs.elder_id = e.id
      LEFT JOIN users u ON hrs.family_id = u.id
      WHERE hrs.share_code = ?
    `, [share_code.toUpperCase()]);

    if (!sharing) {
      return res.status(404).json({
        success: false,
        message: '分享码无效或已过期'
      });
    }

    if (!sharing.is_active) {
      return res.status(403).json({
        success: false,
        message: '该授权已被撤销'
      });
    }

    const today = new Date().toISOString().split('T')[0];
    if (sharing.start_date && sharing.start_date > today) {
      return res.status(403).json({
        success: false,
        message: '该授权尚未生效'
      });
    }

    if (!sharing.is_permanent && sharing.end_date && sharing.end_date < today) {
      return res.status(403).json({
        success: false,
        message: '该授权已过期'
      });
    }

    const accessScope = sharing.access_scope ? JSON.parse(sharing.access_scope) : [];
    const isAllAccess = accessScope.includes('all');

    let healthData = {
      basic_info: {
        name: sharing.elder_name,
        age: sharing.age,
        gender: sharing.gender,
        health_status: sharing.health_status,
        medical_history: sharing.medical_history,
        dietary_restrictions: sharing.dietary_restrictions,
        family_name: sharing.family_name,
        family_phone: sharing.family_phone
      }
    };

    if (isAllAccess || accessScope.includes('vital_signs')) {
      const vitalSigns = await query(`
        SELECT * FROM vital_signs 
        WHERE elder_id = ? 
        ORDER BY measurement_date DESC, measurement_time DESC
        LIMIT 100
      `, [sharing.elder_id]);
      healthData.vital_signs = vitalSigns;
    }

    if (isAllAccess || accessScope.includes('medication')) {
      const medications = await query(`
        SELECT * FROM medication_reminders 
        WHERE elder_id = ? AND is_active = 1
        ORDER BY created_at DESC
      `, [sharing.elder_id]);
      healthData.medications = medications.map(m => ({
        ...m,
        administration_time: m.administration_time ? JSON.parse(m.administration_time) : []
      }));

      const recentMedicationRecords = await query(`
        SELECT mr.*, r.medication_name 
        FROM medication_records mr
        LEFT JOIN medication_reminders r ON mr.reminder_id = r.id
        WHERE mr.elder_id = ?
        ORDER BY mr.scheduled_date DESC, mr.scheduled_time DESC
        LIMIT 50
      `, [sharing.elder_id]);
      healthData.medication_records = recentMedicationRecords;
    }

    if (isAllAccess || accessScope.includes('medical_history')) {
      healthData.medical_history = {
        health_status: sharing.health_status,
        medical_history: sharing.medical_history,
        dietary_restrictions: sharing.dietary_restrictions
      };
    }

    if (isAllAccess || accessScope.includes('service_records')) {
      const serviceRecords = await query(`
        SELECT sr.*, u.name as caregiver_name 
        FROM service_records sr
        LEFT JOIN users u ON sr.caregiver_id = u.id
        WHERE sr.elder_id = ?
        ORDER BY sr.service_date DESC
        LIMIT 50
      `, [sharing.elder_id]);
      healthData.service_records = serviceRecords;
    }

    await run(`
      UPDATE health_record_sharing 
      SET view_count = view_count + 1, 
          last_accessed_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `, [sharing.id]);

    res.json({
      success: true,
      data: {
        sharing: {
          ...sharing,
          access_scope: accessScope
        },
        health_data: healthData
      }
    });
  } catch (error) {
    console.error('查看健康档案错误:', error);
    res.status(500).json({
      success: false,
      message: '查看健康档案失败',
      error: error.message
    });
  }
});

// 获取授权详情
router.get('/:id', authorizeRoles(['family', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;

    const sharing = await get(`
      SELECT hrs.*, 
             e.name as elder_name, e.age, e.gender,
             u.name as family_name
      FROM health_record_sharing hrs
      LEFT JOIN elders e ON hrs.elder_id = e.id
      LEFT JOIN users u ON hrs.family_id = u.id
      WHERE hrs.id = ?
    `, [parseInt(id)]);

    if (!sharing) {
      return res.status(404).json({
        success: false,
        message: '授权记录不存在'
      });
    }

    if (req.user.role === 'family' && sharing.family_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: '无权限访问该授权'
      });
    }

    res.json({
      success: true,
      data: {
        ...sharing,
        access_scope: sharing.access_scope ? JSON.parse(sharing.access_scope) : []
      }
    });
  } catch (error) {
    console.error('获取授权详情错误:', error);
    res.status(500).json({
      success: false,
      message: '获取授权详情失败',
      error: error.message
    });
  }
});

// 撤销授权
router.put('/:id/revoke', authorizeRoles(['family']), async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const sharing = await get(
      'SELECT * FROM health_record_sharing WHERE id = ?',
      [parseInt(id)]
    );

    if (!sharing) {
      return res.status(404).json({
        success: false,
        message: '授权记录不存在'
      });
    }

    if (sharing.family_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: '无权限操作该授权'
      });
    }

    await run(`
      UPDATE health_record_sharing 
      SET is_active = 0, 
          revoked_at = CURRENT_TIMESTAMP,
          revoked_by = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [req.user.id, parseInt(id)]);

    res.json({
      success: true,
      message: '授权已撤销'
    });
  } catch (error) {
    console.error('撤销授权错误:', error);
    res.status(500).json({
      success: false,
      message: '撤销授权失败',
      error: error.message
    });
  }
});

// 更新授权
router.put('/:id', authorizeRoles(['family']), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      recipient_name,
      recipient_contact,
      share_purpose,
      access_scope,
      end_date,
      is_permanent
    } = req.body;

    const existingSharing = await get(
      'SELECT * FROM health_record_sharing WHERE id = ?',
      [parseInt(id)]
    );

    if (!existingSharing) {
      return res.status(404).json({
        success: false,
        message: '授权记录不存在'
      });
    }

    if (existingSharing.family_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: '无权限操作该授权'
      });
    }

    await run(`
      UPDATE health_record_sharing SET 
        recipient_name = ?,
        recipient_contact = ?,
        share_purpose = ?,
        access_scope = ?,
        end_date = ?,
        is_permanent = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      recipient_name || existingSharing.recipient_name,
      recipient_contact !== undefined ? recipient_contact : existingSharing.recipient_contact,
      share_purpose !== undefined ? share_purpose : existingSharing.share_purpose,
      access_scope ? JSON.stringify(access_scope) : existingSharing.access_scope,
      is_permanent ? null : (end_date !== undefined ? end_date : existingSharing.end_date),
      is_permanent !== undefined ? (is_permanent ? 1 : 0) : existingSharing.is_permanent,
      parseInt(id)
    ]);

    res.json({
      success: true,
      message: '授权已更新'
    });
  } catch (error) {
    console.error('更新授权错误:', error);
    res.status(500).json({
      success: false,
      message: '更新授权失败',
      error: error.message
    });
  }
});

// 删除授权
router.delete('/:id', authorizeRoles(['family']), async (req, res) => {
  try {
    const { id } = req.params;

    const existingSharing = await get(
      'SELECT * FROM health_record_sharing WHERE id = ?',
      [parseInt(id)]
    );

    if (!existingSharing) {
      return res.status(404).json({
        success: false,
        message: '授权记录不存在'
      });
    }

    if (existingSharing.family_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: '无权限删除该授权'
      });
    }

    await run('DELETE FROM health_record_sharing WHERE id = ?', [parseInt(id)]);

    res.json({
      success: true,
      message: '授权已删除'
    });
  } catch (error) {
    console.error('删除授权错误:', error);
    res.status(500).json({
      success: false,
      message: '删除授权失败',
      error: error.message
    });
  }
});

module.exports = router;
