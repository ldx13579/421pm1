const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { get, run, query } = require('../database/db');
const deviceManager = require('../devices/manager');

router.use(authenticateToken);

router.get('/drivers', authorizeRoles(['family', 'caregiver', 'medical']), (req, res) => {
  try {
    const drivers = deviceManager.getAvailableDrivers();
    
    res.json({
      success: true,
      data: drivers
    });
  } catch (error) {
    console.error('获取驱动列表错误:', error);
    res.status(500).json({
      success: false,
      message: '获取驱动列表失败',
      error: error.message
    });
  }
});

router.get('/', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { elder_id, device_type } = req.query;
    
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
    
    const devices = await deviceManager.getUserDevices(parseInt(elder_id), device_type);
    
    res.json({
      success: true,
      data: devices
    });
  } catch (error) {
    console.error('获取设备列表错误:', error);
    res.status(500).json({
      success: false,
      message: '获取设备列表失败',
      error: error.message
    });
  }
});

router.post('/register', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { elder_id, brand, device_type, device_serial, model, config } = req.body;
    
    if (!elder_id || !brand || !device_type || !device_serial) {
      return res.status(400).json({
        success: false,
        message: '请填写必填项：老人ID、品牌、设备类型、设备序列号'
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
    
    const result = await deviceManager.registerDevice({
      elder_id: parseInt(elder_id),
      brand,
      device_type,
      device_serial,
      model,
      config
    });
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    res.status(201).json({
      success: true,
      message: '设备注册成功',
      data: { deviceId: result.deviceId }
    });
  } catch (error) {
    console.error('注册设备错误:', error);
    res.status(500).json({
      success: false,
      message: '注册设备失败',
      error: error.message
    });
  }
});

router.post('/:id/connect', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const device = await get('SELECT * FROM devices WHERE id = ?', [parseInt(id)]);
    
    if (!device) {
      return res.status(404).json({
        success: false,
        message: '设备不存在'
      });
    }
    
    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [device.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限操作该设备'
        });
      }
    }
    
    const result = await deviceManager.connectDevice(parseInt(id));
    
    res.json({
      success: result.success,
      message: result.message
    });
  } catch (error) {
    console.error('连接设备错误:', error);
    res.status(500).json({
      success: false,
      message: '连接设备失败',
      error: error.message
    });
  }
});

router.post('/:id/disconnect', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const device = await get('SELECT * FROM devices WHERE id = ?', [parseInt(id)]);
    
    if (!device) {
      return res.status(404).json({
        success: false,
        message: '设备不存在'
      });
    }
    
    const result = await deviceManager.disconnectDevice(parseInt(id));
    
    res.json({
      success: result.success,
      message: result.message
    });
  } catch (error) {
    console.error('断开设备错误:', error);
    res.status(500).json({
      success: false,
      message: '断开设备失败',
      error: error.message
    });
  }
});

router.post('/:id/sync', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const device = await get('SELECT * FROM devices WHERE id = ?', [parseInt(id)]);
    
    if (!device) {
      return res.status(404).json({
        success: false,
        message: '设备不存在'
      });
    }
    
    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [device.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限操作该设备'
        });
      }
    }
    
    const result = await deviceManager.readDeviceData(parseInt(id));
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    res.json({
      success: true,
      data: result.data
    });
  } catch (error) {
    console.error('同步设备数据错误:', error);
    res.status(500).json({
      success: false,
      message: '同步设备数据失败',
      error: error.message
    });
  }
});

router.put('/:id', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;
    const { model, config, is_active } = req.body;
    
    const device = await get('SELECT * FROM devices WHERE id = ?', [parseInt(id)]);
    
    if (!device) {
      return res.status(404).json({
        success: false,
        message: '设备不存在'
      });
    }
    
    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [device.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限操作该设备'
        });
      }
    }
    
    await run(`
      UPDATE devices SET 
        model = COALESCE(?, model),
        config = COALESCE(?, config),
        is_active = COALESCE(?, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      model,
      config ? JSON.stringify(config) : undefined,
      is_active !== undefined ? parseInt(is_active) : undefined,
      parseInt(id)
    ]);
    
    res.json({
      success: true,
      message: '设备已更新'
    });
  } catch (error) {
    console.error('更新设备错误:', error);
    res.status(500).json({
      success: false,
      message: '更新设备失败',
      error: error.message
    });
  }
});

router.delete('/:id', authorizeRoles(['family', 'caregiver', 'medical']), async (req, res) => {
  try {
    const { id } = req.params;
    
    const device = await get('SELECT * FROM devices WHERE id = ?', [parseInt(id)]);
    
    if (!device) {
      return res.status(404).json({
        success: false,
        message: '设备不存在'
      });
    }
    
    if (req.user.role === 'family') {
      const elder = await get(
        'SELECT * FROM elders WHERE id = ? AND family_id = ?',
        [device.elder_id, req.user.id]
      );
      if (!elder) {
        return res.status(403).json({
          success: false,
          message: '无权限操作该设备'
        });
      }
    }
    
    await deviceManager.disconnectDevice(parseInt(id));
    
    await run('DELETE FROM devices WHERE id = ?', [parseInt(id)]);
    
    res.json({
      success: true,
      message: '设备已删除'
    });
  } catch (error) {
    console.error('删除设备错误:', error);
    res.status(500).json({
      success: false,
      message: '删除设备失败',
      error: error.message
    });
  }
});

module.exports = router;
