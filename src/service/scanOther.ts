import { Provide, App } from '@midwayjs/decorator';

import { InjectEntityModel } from '@midwayjs/orm';
import { Repository } from 'typeorm';
import { CoinPrice } from '../entity/coin_price';
import axios from 'axios';

const { chromium } = require('playwright');

@Provide()
export class ScanOtherService {
  @InjectEntityModel(CoinPrice)
  coinPriceModel: Repository<CoinPrice>;

  constructor(@App() private app) {} // 注入 app

  public netConfig;

  initParams(netname: string) {
    const netConfig = this.app.config.net;
    const foundItem = netConfig.find(item => item.net_name === netname);
    if (!foundItem) {
      throw new Error('lack net config');
    }
    this.netConfig = foundItem;
  }

  sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async doProcess(netname: string) {
    this.initParams(netname);
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    });

    // 注入脚本，启动时就覆盖一些指纹信息
    await context.addInitScript(() => {
      // 让 navigator.webdriver 返回 false
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });

      // 修改 navigator.languages，防止暴露空或异常
      Object.defineProperty(navigator, 'languages', {
        get: () => ['zh-CN', 'zh', 'en-US', 'en'],
      });

      // 修改 navigator.plugins 长度（插件）
      Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5],  // 模拟有插件
      });

      // 伪造 chrome 对象（部分检测会看这个）
      (window as any).chrome = {
        runtime: {},
        // 可继续模拟其他chrome对象属性
      };

      // 屏蔽 WebGL 调用检测（可选，复杂一点）
      const getParameter = WebGLRenderingContext.prototype.getParameter;
      WebGLRenderingContext.prototype.getParameter = function (parameter) {
        // 关键参数替换成真实值或者合理值
        if (parameter === 37445) return 'Intel Inc.';
        if (parameter === 37446) return 'Intel Iris OpenGL Engine';
        return getParameter.call(this, parameter);
      };
    });

    const page = await context.newPage();

    // 先访问主页，触发Cloudflare验证
    await page.goto('https://bscscan.com/advanced-filter?tkn=0x26b20ea5c29b12abeb27b521045d823b24222fc8&txntype=2&amt=1000000~10000000');

    // 这里等待验证成功的元素出现或验证通过的条件
    try {
      await page.waitForSelector('#challenge-success-text', { timeout: 120000 });
      console.log('Cloudflare验证成功');
    } catch (e) {
      console.log('Cloudflare验证未通过或超时');
    }

    // 验证成功后再访问目标页面
    //await page.goto('https://bscscan.com/advanced-filter?tkn=0x26b20ea5c29b12abeb27b521045d823b24222fc8&txntype=2&amt=1000000~10000000');

    // 等待正常页面加载
    await page.waitForLoadState('networkidle');

    // 拿内容
    const html = await page.content();
    console.log(html);

    await browser.close();
  }

  async fetchData(baseUrl, netnameid, addresses) {
    const proxy = {
      host: '127.0.0.1',
      port: 7890,
      protocol: 'http',
    };
    const url = `${baseUrl}/simple/networks/${netnameid}/token_price/${addresses}`;
    console.log('url', url);
    const options = {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }, // 这里的 Content-Type 需要符合实际 API 要求
      proxy,
    };
    try {
      const response = await axios(url, options);
      return response.data;
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }
}
