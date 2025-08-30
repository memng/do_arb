// src/listener.js
const { ethers } = require('ethers');
const doArb = require('./src/data/do_arb.json');
const logger = require('./logger'); // 引入日志模块

class ContractListener {
  constructor() {
    //sepolia
    // const wsUrl =
    //   'wss://sepolia.infura.io/ws/v3/19882a7e04f9459baff6d6ea076dc74b';
    // const cAddress = '0x08852Ff0E694190F32D80Acde3D6B5bdc663713c';
    //sepolia_alchemy
    const wsUrl =
      'wss://eth-sepolia.g.alchemy.com/v2/M8R4EfGoN6PjmTMYIVwS4o2TOmJTAOG9';
    const cAddress = '0x748df936553f0f690cf2b378c0edc1596b75743a';
    // //op_infura
    // const wsUrl =
    //   'wss://optimism-mainnet.infura.io/ws/v3/19882a7e04f9459baff6d6ea076dc74b';
    // const cAddress = '0xDb4C1dd26189B010CDE1ceE3339653487A34522c';

    this.provider = new ethers.providers.WebSocketProvider(wsUrl);
    this.contract = new ethers.Contract(cAddress, doArb, this.provider);

    this.startListening();
  }

  startListening() {
    this.contract.on('FlashLoanExecuted', (sender, value) => {
      logger.info('FlashLoanExecuted %j', { sender, value });
      // 在这里处理事件
    });

    this.contract.on('SushiSwapExecuted', (sender, value) => {
      logger.info('SushiSwapExecuted %j', { sender, value });
      // 在这里处理事件
    });
    //
    this.contract.on('UniswapSwapExecuted', (sender, value) => {
      logger.info('UniswapSwapExecuted %j', { sender, value });
      // 在这里处理事件
    });
    this.provider.on('error', error => {
      logger.error('WebSocket_error %j：', error);
    });
  }
}

// 全局实例
let contractListenerInstance;

const getContractListenerInstance = () => {
  if (!contractListenerInstance) {
    contractListenerInstance = new ContractListener();
  }
  return contractListenerInstance;
};

module.exports = { getContractListenerInstance };
