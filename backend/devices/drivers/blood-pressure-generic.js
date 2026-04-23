const DeviceInterface = require('../interface');

class GenericBloodPressureDriver extends DeviceInterface {
  constructor(config) {
    super(config);
    this.deviceType = 'blood_pressure_monitor';
  }

  static getSupportedTypes() {
    return ['blood_pressure_monitor'];
  }

  static getBrand() {
    return 'generic';
  }

  async connect() {
    console.log(`[BP Driver] 尝试连接设备: ${this.config.deviceId || '未知设备'}`);
    this.connected = true;
    return { success: true, message: '设备已连接' };
  }

  async disconnect() {
    this.connected = false;
    return { success: true, message: '设备已断开' };
  }

  async readData() {
    if (!this.connected) {
      throw new Error('设备未连接');
    }
    
    const systolic = Math.floor(Math.random() * 60) + 110;
    const diastolic = Math.floor(Math.random() * 30) + 60;
    const heartRate = Math.floor(Math.random() * 30) + 60;
    
    return {
      device_type: 'blood_pressure_monitor',
      systolic_pressure: systolic,
      diastolic_pressure: diastolic,
      pulse_pressure: systolic - diastolic,
      heart_rate: heartRate,
      measurement_time: new Date().toISOString(),
      device_serial: this.config.deviceSerial || 'UNKNOWN',
      brand: this.constructor.getBrand()
    };
  }

  async getDeviceInfo() {
    return {
      type: this.deviceType,
      brand: this.constructor.getBrand(),
      model: this.config.model || 'Generic BP Monitor',
      serial: this.config.deviceSerial || 'UNKNOWN',
      connected: this.connected
    };
  }
}

module.exports = GenericBloodPressureDriver;
