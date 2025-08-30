const WebFramework = require('@midwayjs/web').Framework;
const web = new WebFramework().configure({
  port: 7001,
});

// 启动事件监听器
// const { getContractListenerInstance } = require('./listener');
// getContractListenerInstance();

const { Bootstrap } = require('@midwayjs/bootstrap');
Bootstrap.load(web).run();
