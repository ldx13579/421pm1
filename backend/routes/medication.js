const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { query, get, run } = require('../database/db');

router.use(authenticateToken);

// 获取用药提醒列表
router.get('/', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { elder_id, is_active, limit = 50, offset = 0 } = req.query;
    
    if (!elder_id) {
      return res.status(400).json({
        success: false,
        message: '请指定老人ID'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [parseInt(elder_id), req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限访问该老人的数据'
        });
      }
    }

    let sql = `
      SELECT mr.*, 
             e.name as elder_name,
             u.name as creator_name
      FROM medication_reminders mr
      LEFT JOIN elders e ON mr.elder_id = e.id
      LEFT JOIN users u ON mr.created_by = u.id
      WHERE mr.elder_id = ?
    `;
    let params = [parseInt(elder_id)];

    if (is_active !== undefined) {
      sql += ' AND mr.is_active = ?';
      params.push(parseInt(is_active));
    }

    sql += ' ORDER BY mr.created_at DESC';
    sql += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const reminders = await query(sql, params);

    const remindersWithJson = reminders.map(r => ({
      ...r,
      administration_time: r.administration_time ? JSON.parse(r.administration_time) : []
    }));

    let countSql = 'SELECT COUNT(*) as total FROM medication_reminders WHERE elder_id = ?';
    let countParams = [parseInt(elder_id)];
    if (is_active !== undefined) {
      countSql += ' AND is_active = ?';
      countParams.push(parseInt(is_active));
    }
    const countResult = await get(countSql, countParams);

    res.json({
      success: true,
      data: {
        items: remindersWithJson,
        total: countResult.total,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('获取用药提醒错误:', error);
    res.status(500).json({
      success: false,
      message: '获取用药提醒失败',
      error: error.message
    });
  }
});

// 获取今日用药计划
router.get('/today', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { elder_id } = req.query;
    const today = new Date().toISOString().split('T')[0];
    
    if (!elder_id) {
      return res.status(400).json({
        success: false,
        message: '请指定老人ID'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [parseInt(elder_id), req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限访问该老人的数据'
        });
      }
    }

    const activeReminders = await query(`
      SELECT mr.*, e.name as elder_name
      FROM medication_reminders mr
      LEFT JOIN elders e ON mr.elder_id = e.id
      WHERE mr.elder_id = ? 
        AND mr.is_active = 1
        AND (mr.duration_start <= ? OR mr.duration_start IS NULL)
        AND (mr.duration_end >= ? OR mr.duration_end IS NULL)
      ORDER BY mr.created_at DESC
    `, [parseInt(elder_id), today, today]);

    let todaySchedule = [];

    for (const reminder of activeReminders) {
      const times = reminder.administration_time ? JSON.parse(reminder.administration_time) : [];
      
      for (const time of times) {
        const existingRecord = await get(`
          SELECT * FROM medication_records 
          WHERE reminder_id = ? 
            AND scheduled_date = ? 
            AND scheduled_time = ?
        `, [reminder.id, today, time]);

        todaySchedule.push({
          reminder_id: reminder.id,
          medication_name: reminder.medication_name,
          generic_name: reminder.generic_name,
          dosage: reminder.dosage,
          administration_type: reminder.administration_type,
          scheduled_date: today,
          scheduled_time: time,
          status: existingRecord ? existingRecord.status : 'pending',
          record_id: existingRecord ? existingRecord.id : null,
          confirmation_method: existingRecord ? existingRecord.confirmation_method : null,
          notes: existingRecord ? existingRecord.notes : null
        });
      }
    }

    todaySchedule.sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));

    const stats = {
      total: todaySchedule.length,
      pending: todaySchedule.filter(s => s.status === 'pending').length,
      taken: todaySchedule.filter(s => s.status === 'taken').length,
      missed: todaySchedule.filter(s => s.status === 'missed').length,
      skipped: todaySchedule.filter(s => s.status === 'skipped').length
    };

    res.json({
      success: true,
      data: {
        date: today,
        schedule: todaySchedule,
        stats
      }
    });
  } catch (error) {
    console.error('获取今日用药计划错误:', error);
    res.status(500).json({
      success: false,
      message: '获取今日用药计划失败',
      error: error.message
    });
  }
});

// 获取服药记录
router.get('/records', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { elder_id, reminder_id, status, start_date, end_date, limit = 50, offset = 0 } = req.query;
    
    if (!elder_id) {
      return res.status(400).json({
        success: false,
        message: '请指定老人ID'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [parseInt(elder_id), req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限访问该老人的数据'
        });
      }
    }

    let sql = `
      SELECT mr.*, 
             r.medication_name, r.dosage, r.administration_type,
             u.name as confirmer_name
      FROM medication_records mr
      LEFT JOIN medication_reminders r ON mr.reminder_id = r.id
      LEFT JOIN users u ON mr.caregiver_id = u.id
      WHERE mr.elder_id = ?
    `;
    let params = [parseInt(elder_id)];

    if (reminder_id) {
      sql += ' AND mr.reminder_id = ?';
      params.push(parseInt(reminder_id));
    }

    if (status) {
      sql += ' AND mr.status = ?';
      params.push(status);
    }

    if (start_date) {
      sql += ' AND mr.scheduled_date >= ?';
      params.push(start_date);
    }

    if (end_date) {
      sql += ' AND mr.scheduled_date <= ?';
      params.push(end_date);
    }

    sql += ' ORDER BY mr.scheduled_date DESC, mr.scheduled_time DESC';
    sql += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const records = await query(sql, params);

    let countSql = 'SELECT COUNT(*) as total FROM medication_records WHERE elder_id = ?';
    let countParams = [parseInt(elder_id)];

    if (reminder_id) {
      countSql += ' AND reminder_id = ?';
      countParams.push(parseInt(reminder_id));
    }
    if (status) {
      countSql += ' AND status = ?';
      countParams.push(status);
    }

    const countResult = await get(countSql, countParams);

    res.json({
      success: true,
      data: {
        items: records,
        total: countResult.total,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('获取服药记录错误:', error);
    res.status(500).json({
      success: false,
      message: '获取服药记录失败',
      error: error.message
    });
  }
});

// 创建用药提醒
router.post('/', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const {
      elder_id,
      medication_name,
      generic_name,
      dosage,
      frequency,
      administration_time,
      administration_type,
      duration_start,
      duration_end,
      quantity,
      refill_threshold,
      physician_name,
      indication,
      side_effects
    } = req.body;

    if (!elder_id || !medication_name || !frequency) {
      return res.status(400).json({
        success: false,
        message: '请填写必填项：老人ID、药品名称、用药频率'
      });
    }

    if (req.user.role === 'family') {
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
    }

    const today = new Date().toISOString().split('T')[0];

    const result = await run(`
      INSERT INTO medication_reminders (
        elder_id, medication_name, generic_name, dosage, frequency,
        administration_time, administration_type, duration_start, duration_end,
        quantity, refill_threshold, physician_name, indication, side_effects,
        is_active, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `, [
      parseInt(elder_id),
      medication_name,
      generic_name || null,
      dosage || null,
      frequency,
      JSON.stringify(administration_time || []),
      administration_type || null,
      duration_start || today,
      duration_end || null,
      quantity !== undefined ? parseInt(quantity) : null,
      refill_threshold !== undefined ? parseInt(refill_threshold) : null,
      physician_name || null,
      indication || null,
      side_effects || null,
      req.user.id
    ]);

    res.status(201).json({
      success: true,
      message: '用药提醒已创建',
      data: {
        id: result.lastID
      }
    });
  } catch (error) {
    console.error('创建用药提醒错误:', error);
    res.status(500).json({
      success: false,
      message: '创建用药提醒失败',
      error: error.message
    });
  }
});

router.post('/confirm-medication', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { reminder_id, elder_id, scheduled_date, scheduled_time, status, confirmation_method, notes } = req.body;

    if (!reminder_id || !elder_id || !scheduled_date || !scheduled_time) {
      return res.status(400).json({
        success: false,
        message: '请填写必填项'
      });
    }

    if (req.user.role === 'family') {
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
    }

    const reminder = await get(
      'SELECT * FROM medication_reminders WHERE id = ?',
      [parseInt(reminder_id)]
    );

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: '用药提醒不存在'
      });
    }

    const today = new Date().toISOString().split('T')[0];
    
    if (scheduled_date > today) {
      return res.status(400).json({
        success: false,
        message: '不能确认未来日期的服药',
        error_code: 'FUTURE_DATE_NOT_ALLOWED'
      });
    }

    const existingRecord = await get(`
      SELECT * FROM medication_records 
      WHERE reminder_id = ? AND scheduled_date = ? AND scheduled_time = ?
    `, [parseInt(reminder_id), scheduled_date, scheduled_time]);

    if (existingRecord) {
      if (['taken', 'missed', 'skipped'].includes(existingRecord.status)) {
        return res.status(400).json({
          success: false,
          message: `该服药记录已标记为${getStatusText(existingRecord.status)}，无法重复操作`,
          error_code: 'ALREADY_CONFIRMED',
          current_status: existingRecord.status
        });
      }

      const activeLock = await get(`
        SELECT * FROM medication_confirmation_locks 
        WHERE reminder_id = ? AND scheduled_date = ? AND scheduled_time = ?
          AND expires_at > CURRENT_TIMESTAMP
      `, [parseInt(reminder_id), scheduled_date, scheduled_time]);

      if (activeLock && activeLock.locked_by !== req.user.id) {
        return res.status(429).json({
          success: false,
          message: '操作正在进行中，请稍后再试',
          error_code: 'OPERATION_IN_PROGRESS'
        });
      }
    }

    const now = new Date();
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const lockExpiresAt = new Date(now.getTime() + 30000).toISOString();

    if (existingRecord) {
      await run(`
        UPDATE medication_records SET 
          status = ?,
          actual_time = ?,
          confirmation_method = ?,
          notes = ?,
          caregiver_id = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [
        status || 'taken',
        currentTime,
        confirmation_method || 'button',
        notes || null,
        ['caregiver', 'medical'].includes(req.user.role) ? req.user.id : null,
        existingRecord.id
      ]);

      if (status === 'taken') {
        await run(`
          UPDATE medication_reminders 
          SET quantity = quantity - 1, updated_at = CURRENT_TIMESTAMP 
          WHERE id = ?
        `, [parseInt(reminder_id)]);
      }

      res.json({
        success: true,
        message: '服药记录已更新',
        data: { 
          id: existingRecord.id,
          status: status || 'taken',
          actual_time: currentTime
        }
      });
    } else {
      await run(`
        INSERT INTO medication_confirmation_locks (
          reminder_id, scheduled_date, scheduled_time, locked_by, expires_at
        ) VALUES (?, ?, ?, ?, ?)
      `, [
        parseInt(reminder_id),
        scheduled_date,
        scheduled_time,
        req.user.id,
        lockExpiresAt
      ]);

      const result = await run(`
        INSERT INTO medication_records (
          reminder_id, elder_id, scheduled_date, scheduled_time,
          actual_time, status, confirmation_method, notes, caregiver_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        parseInt(reminder_id),
        parseInt(elder_id),
        scheduled_date,
        scheduled_time,
        currentTime,
        status || 'taken',
        confirmation_method || 'button',
        notes || null,
        ['caregiver', 'medical'].includes(req.user.role) ? req.user.id : null
      ]);

      if (status === 'taken') {
        await run(`
          UPDATE medication_reminders 
          SET quantity = quantity - 1, updated_at = CURRENT_TIMESTAMP 
          WHERE id = ?
        `, [parseInt(reminder_id)]);
      }

      await run(`
        DELETE FROM medication_confirmation_locks 
        WHERE reminder_id = ? AND scheduled_date = ? AND scheduled_time = ?
      `, [parseInt(reminder_id), scheduled_date, scheduled_time]);

      res.status(201).json({
        success: true,
        message: '服药记录已创建',
        data: { 
          id: result.lastID,
          status: status || 'taken',
          actual_time: currentTime
        }
      });
    }
  } catch (error) {
    console.error('确认服药错误:', error);
    res.status(500).json({
      success: false,
      message: '确认服药失败',
      error: error.message
    });
  }
});

function getStatusText(status) {
  const statusMap = {
    'pending': '待确认',
    'taken': '已服药',
    'missed': '漏服',
    'skipped': '已跳过'
  };
  return statusMap[status] || status;
}

// 标记漏服
router.post('/mark-missed', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { record_id, notes } = req.body;

    if (!record_id) {
      return res.status(400).json({
        success: false,
        message: '请指定记录ID'
      });
    }

    const existingRecord = await get(
      'SELECT * FROM medication_records WHERE id = ?',
      [parseInt(record_id)]
    );

    if (!existingRecord) {
      return res.status(404).json({
        success: false,
        message: '服药记录不存在'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT e.* FROM elders e JOIN medication_records mr ON e.id = mr.elder_id WHERE mr.id = ? AND e.family_id = ?',
        [parseInt(record_id), req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限操作该数据'
        });
      }
    }

    const reminder = await get(
      'SELECT * FROM medication_reminders WHERE id = ?',
      [existingRecord.reminder_id]
    );

    await run(`
      UPDATE medication_records SET 
        status = 'missed',
        notes = ?,
        family_notified = 0,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [notes || null, parseInt(record_id)]);

    res.json({
      success: true,
      message: '已标记为漏服'
    });
  } catch (error) {
    console.error('标记漏服错误:', error);
    res.status(500).json({
      success: false,
      message: '标记漏服失败',
      error: error.message
    });
  }
});

// 获取用药提醒详情
router.get('/:id', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;

    const reminder = await get(`
      SELECT mr.*, 
             e.name as elder_name, e.age as elder_age,
             u.name as creator_name
      FROM medication_reminders mr
      LEFT JOIN elders e ON mr.elder_id = e.id
      LEFT JOIN users u ON mr.created_by = u.id
      WHERE mr.id = ?
    `, [parseInt(id)]);

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: '用药提醒不存在'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [reminder.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限访问该数据'
        });
      }
    }

    res.json({
      success: true,
      data: {
        ...reminder,
        administration_time: reminder.administration_time ? JSON.parse(reminder.administration_time) : []
      }
    });
  } catch (error) {
    console.error('获取用药提醒详情错误:', error);
    res.status(500).json({
      success: false,
      message: '获取用药提醒详情失败',
      error: error.message
    });
  }
});

// 更新用药提醒
router.put('/:id', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      medication_name,
      generic_name,
      dosage,
      frequency,
      administration_time,
      administration_type,
      duration_start,
      duration_end,
      quantity,
      refill_threshold,
      physician_name,
      indication,
      side_effects,
      is_active
    } = req.body;

    const existingReminder = await get(
      'SELECT * FROM medication_reminders WHERE id = ?',
      [parseInt(id)]
    );

    if (!existingReminder) {
      return res.status(404).json({
        success: false,
        message: '用药提醒不存在'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [existingReminder.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限操作该数据'
        });
      }
    }

    await run(`
      UPDATE medication_reminders SET 
        medication_name = ?,
        generic_name = ?,
        dosage = ?,
        frequency = ?,
        administration_time = ?,
        administration_type = ?,
        duration_start = ?,
        duration_end = ?,
        quantity = ?,
        refill_threshold = ?,
        physician_name = ?,
        indication = ?,
        side_effects = ?,
        is_active = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      medication_name || existingReminder.medication_name,
      generic_name !== undefined ? generic_name : existingReminder.generic_name,
      dosage !== undefined ? dosage : existingReminder.dosage,
      frequency || existingReminder.frequency,
      administration_time ? JSON.stringify(administration_time) : existingReminder.administration_time,
      administration_type !== undefined ? administration_type : existingReminder.administration_type,
      duration_start || existingReminder.duration_start,
      duration_end !== undefined ? duration_end : existingReminder.duration_end,
      quantity !== undefined ? parseInt(quantity) : existingReminder.quantity,
      refill_threshold !== undefined ? parseInt(refill_threshold) : existingReminder.refill_threshold,
      physician_name !== undefined ? physician_name : existingReminder.physician_name,
      indication !== undefined ? indication : existingReminder.indication,
      side_effects !== undefined ? side_effects : existingReminder.side_effects,
      is_active !== undefined ? parseInt(is_active) : existingReminder.is_active,
      parseInt(id)
    ]);

    res.json({
      success: true,
      message: '用药提醒已更新'
    });
  } catch (error) {
    console.error('更新用药提醒错误:', error);
    res.status(500).json({
      success: false,
      message: '更新用药提醒失败',
      error: error.message
    });
  }
});

// 删除用药提醒
router.delete('/:id', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;

    const existingReminder = await get(
      'SELECT * FROM medication_reminders WHERE id = ?',
      [parseInt(id)]
    );

    if (!existingReminder) {
      return res.status(404).json({
        success: false,
        message: '用药提醒不存在'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [existingReminder.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限删除该数据'
        });
      }
    }

    await run('DELETE FROM medication_records WHERE reminder_id = ?', [parseInt(id)]);
    await run('DELETE FROM medication_reminders WHERE id = ?', [parseInt(id)]);

    res.json({
      success: true,
      message: '用药提醒已删除'
    });
  } catch (error) {
    console.error('删除用药提醒错误:', error);
    res.status(500).json({
      success: false,
      message: '删除用药提醒失败',
      error: error.message
    });
  }
});

module.exports = router;
