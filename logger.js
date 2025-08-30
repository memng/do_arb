const { createLogger } = require('@midwayjs/logger');

// 创建一个新的日志记录器
const logger = createLogger('myLogger', {
  level: 'info',
  dir: 'contract_logs', // 设置日志文件存储的目录
  fileLogName: 'app.log',
});

module.exports = logger; // 导出 logger 实例
