class DeviceInterface {
  constructor(config) {
    this.config = config;
    this.connected = false;
  }

  async connect() {
    throw new Error('connect() must be implemented by driver');
  }

  async disconnect() {
    throw new Error('disconnect() must be implemented by driver');
  }

  async readData() {
    throw new Error('readData() must be implemented by driver');
  }

  async getDeviceInfo() {
    throw new Error('getDeviceInfo() must be implemented by driver');
  }

  static getSupportedTypes() {
    throw new Error('getSupportedTypes() must be implemented by driver');
  }

  static getBrand() {
    throw new Error('getBrand() must be implemented by driver');
  }
}

module.exports = DeviceInterface;
