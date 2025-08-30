import { Provide, App } from '@midwayjs/decorator';

import { InjectEntityModel } from '@midwayjs/orm';
import { Repository } from 'typeorm';
import { CoinPrice } from '../entity/coin_price';
import axios from 'axios';

import puppeteer from 'puppeteer';
import { addExtra } from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

const puppeteerExtra = addExtra(puppeteer);
puppeteerExtra.use(StealthPlugin());

@Provide()
export class ScanService {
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
    const browser = await puppeteerExtra.launch({
      headless: false, // puppeteer v20+ 推荐用 'new' 模式
      defaultViewport: null, // 全尺寸窗口
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    

    try {
      const url = 'https://bscscan.com/advanced-filter?tkn=0x26b20ea5c29b12abeb27b521045d823b24222fc8&txntype=2&amt=1000000~10000000';
      const page = await browser.newPage();

      // 设置 User-Agent（可以不设置，因为 stealth 插件会自动注入）
      //await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

      await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: 30000,
      });

      //等待页面通过 Cloudflare 验证（可以等待特定选择器或非 Cloudflare title）
      await page.waitForFunction(() => document.title !== 'Just a moment...', {
        timeout: 2400000,
      });

      // 等待数据块渲染（你可以根据页面结构调整这个 selector）
      await page.waitForSelector('#ContentPlaceHolder1_divresult', {
        timeout: 30000,
      });

      // 获取 HTML 内容
      const html = await page.content();
      console.log(html);
      return html;
    } finally {
      await browser.close();
    }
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
