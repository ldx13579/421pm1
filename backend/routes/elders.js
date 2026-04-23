const express = require('express');
const { get, run, query } = require('../database/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// 获取当前家属的所有老人信息
router.get('/', authenticateToken, authorizeRoles('family'), async (req, res) => {
  try {
    const familyId = req.user.id;
    const elders = await query('SELECT * FROM elders WHERE family_id = ? ORDER BY created_at DESC', [familyId]);

    res.json({
      success: true,
      data: elders
    });
  } catch (error) {
    console.error('获取老人列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 获取单个老人信息
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const elderId = req.params.id;
    const userId = req.user.id;
    const userRole = req.user.role;

    let elder;
    
    if (userRole === 'family') {
      // 家属只能查看自己的老人
      elder = await get('SELECT * FROM elders WHERE id = ? AND family_id = ?', [elderId, userId]);
    } else {
      // 护工和医护人员可以查看被分配的老人
      elder = await get('SELECT * FROM elders WHERE id = ?', [elderId]);
    }

    if (!elder) {
      return res.status(404).json({
        success: false,
        message: '老人信息不存在或权限不足'
      });
    }

    res.json({
      success: true,
      data: elder
    });
  } catch (error) {
    console.error('获取老人信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 添加老人信息
router.post('/', authenticateToken, authorizeRoles('family'), async (req, res) => {
  try {
    const familyId = req.user.id;
    const { 
      name, 
      age, 
      gender, 
      id_card, 
      health_status, 
      medical_history, 
      dietary_restrictions, 
      address, 
      phone, 
      emergency_contact, 
      emergency_phone, 
      photo, 
      notes 
    } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: '老人姓名不能为空'
      });
    }

    // 检查身份证号是否已存在（如果提供了）
    if (id_card) {
      const existingElder = await get('SELECT * FROM elders WHERE id_card = ?', [id_card]);
      if (existingElder) {
        return res.status(400).json({
          success: false,
          message: '该身份证号已被注册'
        });
      }
    }

    const result = await run(
      `INSERT INTO elders (
        family_id, name, age, gender, id_card, health_status, 
        medical_history, dietary_restrictions, address, phone, 
        emergency_contact, emergency_phone, photo, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        familyId, name, age, gender, id_card, health_status,
        medical_history, dietary_restrictions, address, phone,
        emergency_contact, emergency_phone, photo, notes
      ]
    );

    res.status(201).json({
      success: true,
      message: '老人信息添加成功',
      data: {
        id: result.id
      }
    });
  } catch (error) {
    console.error('添加老人信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 更新老人信息
router.put('/:id', authenticateToken, authorizeRoles('family'), async (req, res) => {
  try {
    const elderId = req.params.id;
    const familyId = req.user.id;
    
    // 检查老人是否属于当前家属
    const existingElder = await get('SELECT * FROM elders WHERE id = ? AND family_id = ?', [elderId, familyId]);
    if (!existingElder) {
      return res.status(404).json({
        success: false,
        message: '老人信息不存在或权限不足'
      });
    }

    const { 
      name, 
      age, 
      gender, 
      id_card, 
      health_status, 
      medical_history, 
      dietary_restrictions, 
      address, 
      phone, 
      emergency_contact, 
      emergency_phone, 
      photo, 
      notes 
    } = req.body;

    const updateFields = [];
    const updateValues = [];

    if (name) {
      updateFields.push('name = ?');
      updateValues.push(name);
    }
    if (age !== undefined) {
      updateFields.push('age = ?');
      updateValues.push(age);
    }
    if (gender) {
      updateFields.push('gender = ?');
      updateValues.push(gender);
    }
    if (id_card) {
      updateFields.push('id_card = ?');
      updateValues.push(id_card);
    }
    if (health_status) {
      updateFields.push('health_status = ?');
      updateValues.push(health_status);
    }
    if (medical_history) {
      updateFields.push('medical_history = ?');
      updateValues.push(medical_history);
    }
    if (dietary_restrictions) {
      updateFields.push('dietary_restrictions = ?');
      updateValues.push(dietary_restrictions);
    }
    if (address) {
      updateFields.push('address = ?');
      updateValues.push(address);
    }
    if (phone) {
      updateFields.push('phone = ?');
      updateValues.push(phone);
    }
    if (emergency_contact) {
      updateFields.push('emergency_contact = ?');
      updateValues.push(emergency_contact);
    }
    if (emergency_phone) {
      updateFields.push('emergency_phone = ?');
      updateValues.push(emergency_phone);
    }
    if (photo) {
      updateFields.push('photo = ?');
      updateValues.push(photo);
    }
    if (notes) {
      updateFields.push('notes = ?');
      updateValues.push(notes);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: '没有需要更新的字段'
      });
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateValues.push(elderId, familyId);

    await run(
      `UPDATE elders SET ${updateFields.join(', ')} WHERE id = ? AND family_id = ?`,
      updateValues
    );

    res.json({
      success: true,
      message: '老人信息更新成功'
    });
  } catch (error) {
    console.error('更新老人信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 删除老人信息
router.delete('/:id', authenticateToken, authorizeRoles('family'), async (req, res) => {
  try {
    const elderId = req.params.id;
    const familyId = req.user.id;

    // 检查老人是否属于当前家属
    const existingElder = await get('SELECT * FROM elders WHERE id = ? AND family_id = ?', [elderId, familyId]);
    if (!existingElder) {
      return res.status(404).json({
        success: false,
        message: '老人信息不存在或权限不足'
      });
    }

    await run('DELETE FROM elders WHERE id = ? AND family_id = ?', [elderId, familyId]);

    res.json({
      success: true,
      message: '老人信息删除成功'
    });
  } catch (error) {
    console.error('删除老人信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

module.exports = router;
