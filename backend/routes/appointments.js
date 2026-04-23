const express = require('express');
const { get, run, query } = require('../database/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// 获取预约列表
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;
    const { status } = req.query;

    let appointments;
    let baseQuery = `
      SELECT a.*, 
             e.name as elder_name,
             e.phone as elder_phone,
             e.address as elder_address,
             u1.name as family_name,
             u2.name as caregiver_name
      FROM appointments a
      LEFT JOIN elders e ON a.elder_id = e.id
      LEFT JOIN users u1 ON a.family_id = u1.id
      LEFT JOIN users u2 ON a.caregiver_id = u2.id
    `;
    let conditions = [];
    let params = [];

    if (userRole === 'family') {
      conditions.push('a.family_id = ?');
      params.push(userId);
    } else if (userRole === 'caregiver') {
      conditions.push('a.caregiver_id = ?');
      params.push(userId);
    }

    if (status) {
      conditions.push('a.status = ?');
      params.push(status);
    }

    if (conditions.length > 0) {
      baseQuery += ' WHERE ' + conditions.join(' AND ');
    }

    baseQuery += ' ORDER BY a.service_date DESC, a.service_time DESC';

    appointments = await query(baseQuery, params);

    res.json({
      success: true,
      data: appointments
    });
  } catch (error) {
    console.error('获取预约列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 获取单个预约详情
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const userId = req.user.id;
    const userRole = req.user.role;

    let baseQuery = `
      SELECT a.*, 
             e.name as elder_name,
             e.age as elder_age,
             e.gender as elder_gender,
             e.health_status as elder_health_status,
             e.medical_history as elder_medical_history,
             e.dietary_restrictions as elder_dietary_restrictions,
             e.phone as elder_phone,
             e.address as elder_address,
             u1.name as family_name,
             u1.phone as family_phone,
             u2.name as caregiver_name,
             u2.phone as caregiver_phone
      FROM appointments a
      LEFT JOIN elders e ON a.elder_id = e.id
      LEFT JOIN users u1 ON a.family_id = u1.id
      LEFT JOIN users u2 ON a.caregiver_id = u2.id
      WHERE a.id = ?
    `;

    let params = [appointmentId];

    if (userRole === 'family') {
      baseQuery += ' AND a.family_id = ?';
      params.push(userId);
    } else if (userRole === 'caregiver') {
      baseQuery += ' AND a.caregiver_id = ?';
      params.push(userId);
    }

    const appointment = await get(baseQuery, params);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: '预约订单不存在或权限不足'
      });
    }

    res.json({
      success: true,
      data: appointment
    });
  } catch (error) {
    console.error('获取预约详情错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 创建预约订单（家属）
router.post('/', authenticateToken, authorizeRoles('family'), async (req, res) => {
  try {
    const familyId = req.user.id;
    const { 
      elder_id, 
      caregiver_id, 
      service_type, 
      service_date, 
      service_time, 
      duration, 
      notes 
    } = req.body;

    if (!elder_id || !service_type || !service_date || !service_time) {
      return res.status(400).json({
        success: false,
        message: '请填写必要信息：老人ID、服务类型、服务日期、服务时间'
      });
    }

    // 验证老人是否属于当前家属
    const elder = await get('SELECT * FROM elders WHERE id = ? AND family_id = ?', [elder_id, familyId]);
    if (!elder) {
      return res.status(404).json({
        success: false,
        message: '老人信息不存在或权限不足'
      });
    }

    // 如果指定了护工，验证护工是否存在
    if (caregiver_id) {
      const caregiver = await get(`
        SELECT u.* FROM users u 
        JOIN caregivers c ON u.id = c.user_id 
        WHERE u.id = ? AND u.role = 'caregiver'
      `, [caregiver_id]);
      
      if (!caregiver) {
        return res.status(400).json({
          success: false,
          message: '指定的护工不存在'
        });
      }
    }

    const result = await run(
      `INSERT INTO appointments (
        elder_id, family_id, caregiver_id, service_type, 
        service_date, service_time, duration, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        elder_id, family_id, caregiver_id || null, service_type,
        service_date, service_time, duration || 60, 
        caregiver_id ? 'confirmed' : 'pending', notes
      ]
    );

    res.status(201).json({
      success: true,
      message: '预约创建成功',
      data: {
        id: result.id
      }
    });
  } catch (error) {
    console.error('创建预约错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 确认预约（护工）
router.put('/:id/confirm', authenticateToken, authorizeRoles('caregiver'), async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const caregiverId = req.user.id;

    // 检查预约是否存在且状态为待确认
    const appointment = await get(
      'SELECT * FROM appointments WHERE id = ? AND status = ?',
      [appointmentId, 'pending']
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: '预约订单不存在或已被处理'
      });
    }

    // 更新预约状态
    await run(
      `UPDATE appointments 
       SET status = ?, caregiver_id = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      ['confirmed', caregiverId, appointmentId]
    );

    res.json({
      success: true,
      message: '预约确认成功'
    });
  } catch (error) {
    console.error('确认预约错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 开始服务（护工）
router.put('/:id/start', authenticateToken, authorizeRoles('caregiver'), async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const caregiverId = req.user.id;

    // 检查预约是否存在且属于当前护工
    const appointment = await get(
      'SELECT * FROM appointments WHERE id = ? AND caregiver_id = ? AND status = ?',
      [appointmentId, caregiverId, 'confirmed']
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: '预约订单不存在或状态不正确'
      });
    }

    // 更新预约状态
    await run(
      `UPDATE appointments 
       SET status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      ['in_progress', appointmentId]
    );

    res.json({
      success: true,
      message: '服务已开始'
    });
  } catch (error) {
    console.error('开始服务错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 完成服务（护工）
router.put('/:id/complete', authenticateToken, authorizeRoles('caregiver'), async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const caregiverId = req.user.id;

    // 检查预约是否存在且属于当前护工
    const appointment = await get(
      'SELECT * FROM appointments WHERE id = ? AND caregiver_id = ? AND status = ?',
      [appointmentId, caregiverId, 'in_progress']
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: '预约订单不存在或状态不正确'
      });
    }

    // 更新预约状态
    await run(
      `UPDATE appointments 
       SET status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      ['completed', appointmentId]
    );

    res.json({
      success: true,
      message: '服务已完成'
    });
  } catch (error) {
    console.error('完成服务错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 取消预约
router.put('/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const appointmentId = req.params.id;
    const userId = req.user.id;
    const userRole = req.user.role;

    // 检查预约是否存在
    let appointment;
    
    if (userRole === 'family') {
      appointment = await get(
        'SELECT * FROM appointments WHERE id = ? AND family_id = ?',
        [appointmentId, userId]
      );
    } else if (userRole === 'caregiver') {
      appointment = await get(
        'SELECT * FROM appointments WHERE id = ? AND caregiver_id = ?',
        [appointmentId, userId]
      );
    }

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: '预约订单不存在或权限不足'
      });
    }

    // 只有待确认或已确认状态可以取消
    if (!['pending', 'confirmed'].includes(appointment.status)) {
      return res.status(400).json({
        success: false,
        message: '当前状态无法取消预约'
      });
    }

    // 更新预约状态
    await run(
      `UPDATE appointments 
       SET status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      ['cancelled', appointmentId]
    );

    res.json({
      success: true,
      message: '预约已取消'
    });
  } catch (error) {
    console.error('取消预约错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

module.exports = router;
