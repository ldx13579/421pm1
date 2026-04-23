const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { query, get, run } = require('../database/db');

router.use(authenticateToken);

// 获取老人的体征数据列表
router.get('/', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { elder_id, type, start_date, end_date, limit = 100, offset = 0 } = req.query;
    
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
      SELECT vs.*, 
             e.name as elder_name,
             u.name as caregiver_name
      FROM vital_signs vs
      LEFT JOIN elders e ON vs.elder_id = e.id
      LEFT JOIN users u ON vs.caregiver_id = u.id
      WHERE vs.elder_id = ?
    `;
    let params = [parseInt(elder_id)];

    if (type) {
      if (type === 'blood_pressure') {
        sql += ' AND (vs.systolic_pressure IS NOT NULL OR vs.diastolic_pressure IS NOT NULL)';
      } else if (type === 'blood_glucose') {
        sql += ' AND vs.blood_glucose IS NOT NULL';
      } else if (type === 'heart_rate') {
        sql += ' AND vs.heart_rate IS NOT NULL';
      } else if (type === 'temperature') {
        sql += ' AND vs.temperature IS NOT NULL';
      } else if (type === 'weight') {
        sql += ' AND vs.weight IS NOT NULL';
      }
    }

    if (start_date) {
      sql += ' AND vs.measurement_date >= ?';
      params.push(start_date);
    }

    if (end_date) {
      sql += ' AND vs.measurement_date <= ?';
      params.push(end_date);
    }

    sql += ' ORDER BY vs.measurement_date DESC, vs.measurement_time DESC';
    sql += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const vitalSigns = await query(sql, params);

    let countSql = 'SELECT COUNT(*) as total FROM vital_signs WHERE elder_id = ?';
    let countParams = [parseInt(elder_id)];

    if (type) {
      if (type === 'blood_pressure') {
        countSql += ' AND (systolic_pressure IS NOT NULL OR diastolic_pressure IS NOT NULL)';
      } else if (type === 'blood_glucose') {
        countSql += ' AND blood_glucose IS NOT NULL';
      }
    }

    const countResult = await get(countSql, countParams);

    res.json({
      success: true,
      data: {
        items: vitalSigns,
        total: countResult.total,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('获取体征数据错误:', error);
    res.status(500).json({
      success: false,
      message: '获取体征数据失败',
      error: error.message
    });
  }
});

// 获取最新的体征数据概览
router.get('/overview', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { elder_id } = req.query;
    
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

    const latestBloodPressure = await get(`
      SELECT systolic_pressure, diastolic_pressure, pulse_pressure, heart_rate, 
             measurement_date, measurement_time, device_type, notes
      FROM vital_signs 
      WHERE elder_id = ? AND systolic_pressure IS NOT NULL
      ORDER BY measurement_date DESC, measurement_time DESC
      LIMIT 1
    `, [parseInt(elder_id)]);

    const latestBloodGlucose = await get(`
      SELECT blood_glucose, glucose_measurement_type, measurement_date, measurement_time, notes
      FROM vital_signs 
      WHERE elder_id = ? AND blood_glucose IS NOT NULL
      ORDER BY measurement_date DESC, measurement_time DESC
      LIMIT 1
    `, [parseInt(elder_id)]);

    const latestHeartRate = await get(`
      SELECT heart_rate, measurement_date, measurement_time, notes
      FROM vital_signs 
      WHERE elder_id = ? AND heart_rate IS NOT NULL
      ORDER BY measurement_date DESC, measurement_time DESC
      LIMIT 1
    `, [parseInt(elder_id)]);

    const latestTemperature = await get(`
      SELECT temperature, measurement_date, measurement_time, notes
      FROM vital_signs 
      WHERE elder_id = ? AND temperature IS NOT NULL
      ORDER BY measurement_date DESC, measurement_time DESC
      LIMIT 1
    `, [parseInt(elder_id)]);

    const latestWeight = await get(`
      SELECT weight, height, bmi, measurement_date, measurement_time, notes
      FROM vital_signs 
      WHERE elder_id = ? AND weight IS NOT NULL
      ORDER BY measurement_date DESC, measurement_time DESC
      LIMIT 1
    `, [parseInt(elder_id)]);

    const latestOxygen = await get(`
      SELECT oxygen_saturation, measurement_date, measurement_time, notes
      FROM vital_signs 
      WHERE elder_id = ? AND oxygen_saturation IS NOT NULL
      ORDER BY measurement_date DESC, measurement_time DESC
      LIMIT 1
    `, [parseInt(elder_id)]);

    const bpTrend = await query(`
      SELECT measurement_date, systolic_pressure, diastolic_pressure, pulse_pressure, heart_rate
      FROM vital_signs 
      WHERE elder_id = ? AND systolic_pressure IS NOT NULL
      ORDER BY measurement_date DESC, measurement_time DESC
      LIMIT 7
    `, [parseInt(elder_id)]);

    const bgTrend = await query(`
      SELECT measurement_date, measurement_time, blood_glucose, glucose_measurement_type
      FROM vital_signs 
      WHERE elder_id = ? AND blood_glucose IS NOT NULL
      ORDER BY measurement_date DESC, measurement_time DESC
      LIMIT 14
    `, [parseInt(elder_id)]);

    res.json({
      success: true,
      data: {
        blood_pressure: latestBloodPressure,
        blood_glucose: latestBloodGlucose,
        heart_rate: latestHeartRate,
        temperature: latestTemperature,
        weight: latestWeight,
        oxygen_saturation: latestOxygen,
        bp_trend: bpTrend.reverse(),
        bg_trend: bgTrend.reverse()
      }
    });
  } catch (error) {
    console.error('获取体征数据概览错误:', error);
    res.status(500).json({
      success: false,
      message: '获取体征数据概览失败',
      error: error.message
    });
  }
});

// 获取体征数据统计
router.get('/statistics', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { elder_id, type, start_date, end_date } = req.query;
    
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

    const statistics = {};

    if (!type || type === 'blood_pressure') {
      let bpSql = `
        SELECT 
          AVG(systolic_pressure) as avg_systolic,
          AVG(diastolic_pressure) as avg_diastolic,
          AVG(pulse_pressure) as avg_pulse_pressure,
          AVG(heart_rate) as avg_heart_rate,
          MAX(systolic_pressure) as max_systolic,
          MIN(systolic_pressure) as min_systolic,
          MAX(diastolic_pressure) as max_diastolic,
          MIN(diastolic_pressure) as min_diastolic,
          COUNT(*) as measurement_count
        FROM vital_signs 
        WHERE elder_id = ? AND systolic_pressure IS NOT NULL
      `;
      let bpParams = [parseInt(elder_id)];

      if (start_date) {
        bpSql += ' AND measurement_date >= ?';
        bpParams.push(start_date);
      }
      if (end_date) {
        bpSql += ' AND measurement_date <= ?';
        bpParams.push(end_date);
      }

      statistics.blood_pressure = await get(bpSql, bpParams);
    }

    if (!type || type === 'blood_glucose') {
      let bgSql = `
        SELECT 
          AVG(blood_glucose) as avg_glucose,
          MAX(blood_glucose) as max_glucose,
          MIN(blood_glucose) as min_glucose,
          COUNT(*) as measurement_count
        FROM vital_signs 
        WHERE elder_id = ? AND blood_glucose IS NOT NULL
      `;
      let bgParams = [parseInt(elder_id)];

      if (start_date) {
        bgSql += ' AND measurement_date >= ?';
        bgParams.push(start_date);
      }
      if (end_date) {
        bgSql += ' AND measurement_date <= ?';
        bgParams.push(end_date);
      }

      statistics.blood_glucose = await get(bgSql, bgParams);
    }

    if (!type || type === 'weight') {
      let weightSql = `
        SELECT 
          AVG(weight) as avg_weight,
          AVG(bmi) as avg_bmi,
          MAX(weight) as max_weight,
          MIN(weight) as min_weight,
          COUNT(*) as measurement_count
        FROM vital_signs 
        WHERE elder_id = ? AND weight IS NOT NULL
      `;
      let weightParams = [parseInt(elder_id)];

      if (start_date) {
        weightSql += ' AND measurement_date >= ?';
        weightParams.push(start_date);
      }
      if (end_date) {
        weightSql += ' AND measurement_date <= ?';
        weightParams.push(end_date);
      }

      statistics.weight = await get(weightSql, weightParams);
    }

    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    console.error('获取体征数据统计错误:', error);
    res.status(500).json({
      success: false,
      message: '获取体征数据统计失败',
      error: error.message
    });
  }
});

// 创建体征数据
router.post('/', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const {
      elder_id,
      measurement_date,
      measurement_time,
      systolic_pressure,
      diastolic_pressure,
      pulse_pressure,
      heart_rate,
      blood_glucose,
      glucose_measurement_type,
      temperature,
      weight,
      height,
      oxygen_saturation,
      respiratory_rate,
      device_type,
      device_serial,
      notes
    } = req.body;

    if (!elder_id || !measurement_date || !measurement_time) {
      return res.status(400).json({
        success: false,
        message: '请填写必填项：老人ID、测量日期、测量时间'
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

    let calculatedPulsePressure = pulse_pressure;
    if (systolic_pressure && diastolic_pressure && !pulse_pressure) {
      calculatedPulsePressure = systolic_pressure - diastolic_pressure;
    }

    let calculatedBMI = null;
    if (weight && height) {
      calculatedBMI = (weight / ((height / 100) * (height / 100))).toFixed(1);
    }

    const result = await run(`
      INSERT INTO vital_signs (
        elder_id, measurement_date, measurement_time,
        systolic_pressure, diastolic_pressure, pulse_pressure,
        heart_rate, blood_glucose, glucose_measurement_type,
        temperature, weight, height, bmi, oxygen_saturation,
        respiratory_rate, device_type, device_serial, notes,
        caregiver_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      parseInt(elder_id),
      measurement_date,
      measurement_time,
      systolic_pressure ? parseInt(systolic_pressure) : null,
      diastolic_pressure ? parseInt(diastolic_pressure) : null,
      calculatedPulsePressure ? parseInt(calculatedPulsePressure) : null,
      heart_rate ? parseInt(heart_rate) : null,
      blood_glucose ? parseFloat(blood_glucose) : null,
      glucose_measurement_type || null,
      temperature ? parseFloat(temperature) : null,
      weight ? parseFloat(weight) : null,
      height ? parseFloat(height) : null,
      calculatedBMI ? parseFloat(calculatedBMI) : null,
      oxygen_saturation ? parseInt(oxygen_saturation) : null,
      respiratory_rate ? parseInt(respiratory_rate) : null,
      device_type || 'manual',
      device_serial || null,
      notes || null,
      ['caregiver', 'medical'].includes(req.user.role) ? req.user.id : null
    ]);

    res.status(201).json({
      success: true,
      message: '体征数据已创建',
      data: {
        id: result.lastID,
        ...req.body,
        pulse_pressure: calculatedPulsePressure,
        bmi: calculatedBMI
      }
    });
  } catch (error) {
    console.error('创建体征数据错误:', error);
    res.status(500).json({
      success: false,
      message: '创建体征数据失败',
      error: error.message
    });
  }
});

// 获取单条体征数据详情
router.get('/:id', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;

    const vitalSign = await get(`
      SELECT vs.*, 
             e.name as elder_name, e.age as elder_age, e.gender,
             u.name as caregiver_name
      FROM vital_signs vs
      LEFT JOIN elders e ON vs.elder_id = e.id
      LEFT JOIN users u ON vs.caregiver_id = u.id
      WHERE vs.id = ?
    `, [parseInt(id)]);

    if (!vitalSign) {
      return res.status(404).json({
        success: false,
        message: '体征数据不存在'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [vitalSign.elder_id, req.user.id]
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
      data: vitalSign
    });
  } catch (error) {
    console.error('获取体征数据详情错误:', error);
    res.status(500).json({
      success: false,
      message: '获取体征数据详情失败',
      error: error.message
    });
  }
});

// 更新体征数据
router.put('/:id', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      measurement_date,
      measurement_time,
      systolic_pressure,
      diastolic_pressure,
      heart_rate,
      blood_glucose,
      glucose_measurement_type,
      temperature,
      weight,
      height,
      oxygen_saturation,
      respiratory_rate,
      device_type,
      device_serial,
      notes
    } = req.body;

    const existingVitalSign = await get(
      'SELECT * FROM vital_signs WHERE id = ?',
      [parseInt(id)]
    );

    if (!existingVitalSign) {
      return res.status(404).json({
        success: false,
        message: '体征数据不存在'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [existingVitalSign.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限操作该数据'
        });
      }
    }

    const newSystolic = systolic_pressure !== undefined ? parseInt(systolic_pressure) : existingVitalSign.systolic_pressure;
    const newDiastolic = diastolic_pressure !== undefined ? parseInt(diastolic_pressure) : existingVitalSign.diastolic_pressure;
    const calculatedPulsePressure = newSystolic && newDiastolic ? newSystolic - newDiastolic : existingVitalSign.pulse_pressure;

    const newWeight = weight !== undefined ? parseFloat(weight) : existingVitalSign.weight;
    const newHeight = height !== undefined ? parseFloat(height) : existingVitalSign.height;
    let calculatedBMI = existingVitalSign.bmi;
    if (newWeight && newHeight) {
      calculatedBMI = (newWeight / ((newHeight / 100) * (newHeight / 100))).toFixed(1);
    }

    await run(`
      UPDATE vital_signs SET 
        measurement_date = ?,
        measurement_time = ?,
        systolic_pressure = ?,
        diastolic_pressure = ?,
        pulse_pressure = ?,
        heart_rate = ?,
        blood_glucose = ?,
        glucose_measurement_type = ?,
        temperature = ?,
        weight = ?,
        height = ?,
        bmi = ?,
        oxygen_saturation = ?,
        respiratory_rate = ?,
        device_type = ?,
        device_serial = ?,
        notes = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      measurement_date || existingVitalSign.measurement_date,
      measurement_time || existingVitalSign.measurement_time,
      newSystolic,
      newDiastolic,
      calculatedPulsePressure,
      heart_rate !== undefined ? parseInt(heart_rate) : existingVitalSign.heart_rate,
      blood_glucose !== undefined ? parseFloat(blood_glucose) : existingVitalSign.blood_glucose,
      glucose_measurement_type !== undefined ? glucose_measurement_type : existingVitalSign.glucose_measurement_type,
      temperature !== undefined ? parseFloat(temperature) : existingVitalSign.temperature,
      newWeight,
      newHeight,
      calculatedBMI,
      oxygen_saturation !== undefined ? parseInt(oxygen_saturation) : existingVitalSign.oxygen_saturation,
      respiratory_rate !== undefined ? parseInt(respiratory_rate) : existingVitalSign.respiratory_rate,
      device_type || existingVitalSign.device_type,
      device_serial !== undefined ? device_serial : existingVitalSign.device_serial,
      notes !== undefined ? notes : existingVitalSign.notes,
      parseInt(id)
    ]);

    res.json({
      success: true,
      message: '体征数据已更新'
    });
  } catch (error) {
    console.error('更新体征数据错误:', error);
    res.status(500).json({
      success: false,
      message: '更新体征数据失败',
      error: error.message
    });
  }
});

// 删除体征数据
router.delete('/:id', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;

    const existingVitalSign = await get(
      'SELECT * FROM vital_signs WHERE id = ?',
      [parseInt(id)]
    );

    if (!existingVitalSign) {
      return res.status(404).json({
        success: false,
        message: '体征数据不存在'
      });
    }

    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [existingVitalSign.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限删除该数据'
        });
      }
    }

    await run('DELETE FROM vital_signs WHERE id = ?', [parseInt(id)]);

    res.json({
      success: true,
      message: '体征数据已删除'
    });
  } catch (error) {
    console.error('删除体征数据错误:', error);
    res.status(500).json({
      success: false,
      message: '删除体征数据失败',
      error: error.message
    });
  }
});

module.exports = router;
