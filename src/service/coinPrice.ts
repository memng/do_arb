import { Provide, App } from '@midwayjs/decorator';
import TokenList from '../data/TokenList.json';
import dayjs from 'dayjs';
import { InjectEntityModel } from '@midwayjs/orm';
import { Repository } from 'typeorm';
import { CoinPrice } from '../entity/coin_price';
import axios from 'axios';

@Provide()
export class CoinPriceService {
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
    const netTokenList = TokenList.tokens.filter(item => item.chainId === this.netConfig.id);
    //console.log('netTokenList', netTokenList);
    // console.log('HTTP Proxy:', process.env.http_proxy);
    // console.log('HTTPS Proxy:', process.env.https_proxy);
    for (const element of netTokenList) {
      const coinPriceReturn = await this.fetchData(this.netConfig.CoinPriceBase, this.netConfig.net_name_id, element.address.toLowerCase());
      console.log('coinPriceReturn', coinPriceReturn);
      const tokenPrices = coinPriceReturn?.data?.attributes?.token_prices;
      const coinPrice = tokenPrices?.[element.address.toLowerCase()];
      if (coinPrice) {
        const insertData = {
          net_name_id: this.netConfig.net_name_id,
          address: element.address.toLowerCase(),
          price: coinPrice,
          create_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          update_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        };
        const updateColumn = ['price', 'update_time'];
        await this.coinPriceModel.createQueryBuilder().insert().into(CoinPrice).values(insertData).orUpdate(updateColumn).execute();
      } else {
        console.log('coinPrice is null', element.address.toLowerCase());
      }
      await this.sleep(3000);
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

  // async fetchData(baseUrl, netnameid, addresses) {
  //   process.env.http_proxy = 'http://127.0.0.1:7890';
  //   process.env.https_proxy = 'http://127.0.0.1:7890';
  //   const url = `${baseUrl}/simple/networks/${netnameid}/token_price/${addresses}`;
  //   console.log('url', url);
  //   const options = {
  //     method: 'GET',
  //     headers: { 'content-type': 'multipart/form-data; boundary=---011000010111000001101001' },
  //   };
  //   //options.body = formData;
  //   try {
  //     const data = await fetch(url, options);
  //     const json = await data.json();
  //     return json;
  //   } catch (error) {
  //     console.error('Error fetching data:', error);
  //   }
  // }
}
