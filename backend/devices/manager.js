const path = require('path');
const fs = require('fs');
const { get, run, query } = require('../database/db');

class DeviceManager {
  constructor() {
    this.drivers = new Map();
    this.connectedDevices = new Map();
    this.loadDrivers();
  }

  loadDrivers() {
    const driversDir = path.join(__dirname, 'drivers');
    
    try {
      const files = fs.readdirSync(driversDir);
      
      files.forEach(file => {
        if (file.endsWith('.js') && file !== 'index.js') {
          try {
            const DriverClass = require(path.join(driversDir, file));
            const brand = DriverClass.getBrand();
            const types = DriverClass.getSupportedTypes();
            
            types.forEach(type => {
              const key = `${brand}_${type}`;
              if (!this.drivers.has(key)) {
                this.drivers.set(key, DriverClass);
                console.log(`[DeviceManager] 加载驱动: ${brand} - ${type}`);
              }
            });
          } catch (err) {
            console.error(`[DeviceManager] 加载驱动失败: ${file}`, err.message);
          }
        }
      });
    } catch (err) {
      console.error('[DeviceManager] 读取驱动目录失败:', err.message);
    }
  }

  getAvailableDrivers() {
    const drivers = [];
    this.drivers.forEach((DriverClass, key) => {
      drivers.push({
        key,
        brand: DriverClass.getBrand(),
        types: DriverClass.getSupportedTypes()
      });
    });
    return drivers;
  }

  async registerDevice(deviceConfig) {
    const { elder_id, brand, device_type, device_serial, model, config } = deviceConfig;
    
    const existing = await get(
      'SELECT * FROM devices WHERE device_serial = ? OR (elder_id = ? AND device_type = ?)',
      [device_serial, elder_id, device_type]
    );
    
    if (existing) {
      return { success: false, message: '设备已注册', deviceId: existing.id };
    }
    
    const driverKey = `${brand}_${device_type}`;
    if (!this.drivers.has(driverKey)) {
      return { success: false, message: `未找到设备驱动: ${brand} - ${device_type}` };
    }
    
    const result = await run(`
      INSERT INTO devices (elder_id, brand, device_type, device_serial, model, config, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `, [
      parseInt(elder_id),
      brand,
      device_type,
      device_serial,
      model || null,
      JSON.stringify(config || {}),
    ]);
    
    return { success: true, deviceId: result.lastID, message: '设备注册成功' };
  }

  async connectDevice(deviceId) {
    const device = await get('SELECT * FROM devices WHERE id = ?', [parseInt(deviceId)]);
    
    if (!device) {
      return { success: false, message: '设备不存在' };
    }
    
    const driverKey = `${device.brand}_${device.device_type}`;
    const DriverClass = this.drivers.get(driverKey);
    
    if (!DriverClass) {
      return { success: false, message: `未找到设备驱动: ${driverKey}` };
    }
    
    const config = device.config ? JSON.parse(device.config) : {};
    config.deviceId = device.id;
    config.deviceSerial = device.device_serial;
    config.model = device.model;
    
    const driver = new DriverClass(config);
    const connectResult = await driver.connect();
    
    if (connectResult.success) {
      this.connectedDevices.set(device.id, driver);
      
      await run(
        'UPDATE devices SET is_connected = 1, last_connected_at = CURRENT_TIMESTAMP WHERE id = ?',
        [device.id]
      );
    }
    
    return connectResult;
  }

  async disconnectDevice(deviceId) {
    const driver = this.connectedDevices.get(deviceId);
    
    if (driver) {
      await driver.disconnect();
      this.connectedDevices.delete(deviceId);
    }
    
    await run('UPDATE devices SET is_connected = 0 WHERE id = ?', [parseInt(deviceId)]);
    
    return { success: true, message: '设备已断开' };
  }

  async readDeviceData(deviceId) {
    let driver = this.connectedDevices.get(deviceId);
    
    if (!driver) {
      const connectResult = await this.connectDevice(deviceId);
      if (!connectResult.success) {
        return connectResult;
      }
      driver = this.connectedDevices.get(deviceId);
    }
    
    try {
      const data = await driver.readData();
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.message };
    }
  }

  async getUserDevices(elderId, deviceType = null) {
    let sql = 'SELECT * FROM devices WHERE elder_id = ?';
    let params = [parseInt(elderId)];
    
    if (deviceType) {
      sql += ' AND device_type = ?';
      params.push(deviceType);
    }
    
    const devices = await query(sql, params);
    
    return devices.map(d => ({
      ...d,
      config: d.config ? JSON.parse(d.config) : {},
      is_connected: this.connectedDevices.has(d.id)
    }));
  }

  async autoSyncAllDevices(elderId) {
    const devices = await this.getUserDevices(elderId);
    const results = [];
    
    for (const device of devices) {
      if (device.is_active) {
        const result = await this.readDeviceData(device.id);
        if (result.success) {
          result.data.device_id = device.id;
          result.data.elder_id = elderId;
          results.push(result.data);
        }
      }
    }
    
    return results;
  }
}

const deviceManager = new DeviceManager();
module.exports = deviceManager;
