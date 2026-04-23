const express = require('express');
const { get, run, query } = require('../database/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// 获取服务记录列表
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;
    const { appointment_id, elder_id } = req.query;

    let baseQuery = `
      SELECT sr.*,
             a.service_type,
             a.service_date,
             a.service_time,
             e.name as elder_name,
             e.age as elder_age,
             u.name as caregiver_name
      FROM service_records sr
      LEFT JOIN appointments a ON sr.appointment_id = a.id
      LEFT JOIN elders e ON sr.elder_id = e.id
      LEFT JOIN users u ON sr.caregiver_id = u.id
    `;
    let conditions = [];
    let params = [];

    if (userRole === 'caregiver') {
      conditions.push('sr.caregiver_id = ?');
      params.push(userId);
    } else if (userRole === 'family') {
      // 家属可以查看自己老人的服务记录
      baseQuery += ` LEFT JOIN elders e2 ON sr.elder_id = e2.id `;
      conditions.push('e2.family_id = ?');
      params.push(userId);
    }

    if (appointment_id) {
      conditions.push('sr.appointment_id = ?');
      params.push(appointment_id);
    }

    if (elder_id) {
      conditions.push('sr.elder_id = ?');
      params.push(elder_id);
    }

    if (conditions.length > 0) {
      baseQuery += ' WHERE ' + conditions.join(' AND ');
    }

    baseQuery += ' ORDER BY sr.service_date DESC, sr.created_at DESC';

    const records = await query(baseQuery, params);

    res.json({
      success: true,
      data: records
    });
  } catch (error) {
    console.error('获取服务记录列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 获取单个服务记录详情
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const recordId = req.params.id;
    const userId = req.user.id;
    const userRole = req.user.role;

    let baseQuery = `
      SELECT sr.*,
             a.service_type,
             a.service_date,
             a.service_time,
             a.notes as appointment_notes,
             e.name as elder_name,
             e.age as elder_age,
             e.gender as elder_gender,
             e.health_status as elder_health_status,
             e.medical_history as elder_medical_history,
             e.dietary_restrictions as elder_dietary_restrictions,
             e.phone as elder_phone,
             e.address as elder_address,
             u.name as caregiver_name,
             u.phone as caregiver_phone
      FROM service_records sr
      LEFT JOIN appointments a ON sr.appointment_id = a.id
      LEFT JOIN elders e ON sr.elder_id = e.id
      LEFT JOIN users u ON sr.caregiver_id = u.id
      WHERE sr.id = ?
    `;

    let params = [recordId];

    if (userRole === 'caregiver') {
      baseQuery += ' AND sr.caregiver_id = ?';
      params.push(userId);
    } else if (userRole === 'family') {
      baseQuery += ` AND e.family_id = ?`;
      params.push(userId);
    }

    const record = await get(baseQuery, params);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: '服务记录不存在或权限不足'
      });
    }

    res.json({
      success: true,
      data: record
    });
  } catch (error) {
    console.error('获取服务记录详情错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 创建服务记录（护工）
router.post('/', authenticateToken, authorizeRoles('caregiver'), async (req, res) => {
  try {
    const caregiverId = req.user.id;
    const { 
      appointment_id, 
      elder_id, 
      service_date, 
      start_time, 
      end_time, 
      health_status, 
      service_details, 
      medication, 
      mood, 
      blood_pressure, 
      heart_rate, 
      temperature, 
      notes, 
      photos 
    } = req.body;

    if (!elder_id || !service_date) {
      return res.status(400).json({
        success: false,
        message: '请填写必要信息：老人ID、服务日期'
      });
    }

    // 如果有关联的预约，验证预约是否存在且属于当前护工
    if (appointment_id) {
      const appointment = await get(
        'SELECT * FROM appointments WHERE id = ? AND caregiver_id = ?',
        [appointment_id, caregiverId]
      );

      if (!appointment) {
        return res.status(404).json({
          success: false,
          message: '预约订单不存在或权限不足'
        });
      }
    }

    const result = await run(
      `INSERT INTO service_records (
        appointment_id, caregiver_id, elder_id, service_date,
        start_time, end_time, health_status, service_details,
        medication, mood, blood_pressure, heart_rate,
        temperature, notes, photos
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        appointment_id || null, caregiverId, elder_id, service_date,
        start_time, end_time, health_status, service_details,
        medication, mood, blood_pressure, heart_rate,
        temperature, notes, photos ? JSON.stringify(photos) : null
      ]
    );

    res.status(201).json({
      success: true,
      message: '服务记录创建成功',
      data: {
        id: result.id
      }
    });
  } catch (error) {
    console.error('创建服务记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 更新服务记录（护工）
router.put('/:id', authenticateToken, authorizeRoles('caregiver'), async (req, res) => {
  try {
    const recordId = req.params.id;
    const caregiverId = req.user.id;

    // 检查服务记录是否存在且属于当前护工
    const existingRecord = await get(
      'SELECT * FROM service_records WHERE id = ? AND caregiver_id = ?',
      [recordId, caregiverId]
    );

    if (!existingRecord) {
      return res.status(404).json({
        success: false,
        message: '服务记录不存在或权限不足'
      });
    }

    const { 
      service_date, 
      start_time, 
      end_time, 
      health_status, 
      service_details, 
      medication, 
      mood, 
      blood_pressure, 
      heart_rate, 
      temperature, 
      notes, 
      photos 
    } = req.body;

    const updateFields = [];
    const updateValues = [];

    if (service_date) {
      updateFields.push('service_date = ?');
      updateValues.push(service_date);
    }
    if (start_time) {
      updateFields.push('start_time = ?');
      updateValues.push(start_time);
    }
    if (end_time) {
      updateFields.push('end_time = ?');
      updateValues.push(end_time);
    }
    if (health_status) {
      updateFields.push('health_status = ?');
      updateValues.push(health_status);
    }
    if (service_details) {
      updateFields.push('service_details = ?');
      updateValues.push(service_details);
    }
    if (medication) {
      updateFields.push('medication = ?');
      updateValues.push(medication);
    }
    if (mood) {
      updateFields.push('mood = ?');
      updateValues.push(mood);
    }
    if (blood_pressure) {
      updateFields.push('blood_pressure = ?');
      updateValues.push(blood_pressure);
    }
    if (heart_rate !== undefined) {
      updateFields.push('heart_rate = ?');
      updateValues.push(heart_rate);
    }
    if (temperature !== undefined) {
      updateFields.push('temperature = ?');
      updateValues.push(temperature);
    }
    if (notes) {
      updateFields.push('notes = ?');
      updateValues.push(notes);
    }
    if (photos) {
      updateFields.push('photos = ?');
      updateValues.push(JSON.stringify(photos));
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: '没有需要更新的字段'
      });
    }

    updateValues.push(recordId, caregiverId);

    await run(
      `UPDATE service_records SET ${updateFields.join(', ')} WHERE id = ? AND caregiver_id = ?`,
      updateValues
    );

    res.json({
      success: true,
      message: '服务记录更新成功'
    });
  } catch (error) {
    console.error('更新服务记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 删除服务记录（护工）
router.delete('/:id', authenticateToken, authorizeRoles('caregiver'), async (req, res) => {
  try {
    const recordId = req.params.id;
    const caregiverId = req.user.id;

    // 检查服务记录是否存在且属于当前护工
    const existingRecord = await get(
      'SELECT * FROM service_records WHERE id = ? AND caregiver_id = ?',
      [recordId, caregiverId]
    );

    if (!existingRecord) {
      return res.status(404).json({
        success: false,
        message: '服务记录不存在或权限不足'
      });
    }

    await run(
      'DELETE FROM service_records WHERE id = ? AND caregiver_id = ?',
      [recordId, caregiverId]
    );

    res.json({
      success: true,
      message: '服务记录删除成功'
    });
  } catch (error) {
    console.error('删除服务记录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

module.exports = router;
