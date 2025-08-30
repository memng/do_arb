import { EggAppConfig, EggAppInfo, PowerPartial } from 'egg';

export type DefaultConfig = PowerPartial<EggAppConfig>;

export default (appInfo: EggAppInfo) => {
  const config = {} as DefaultConfig;

  // use for cookie sign key, should change to your own and keep security
  config.keys = appInfo.name + '_1728977323051_5241';

  // add your config here
  config.middleware = [];

  config.midwayFeature = {
    // true 代表使用 midway logger
    // false 或者为空代表使用 egg-logger
    replaceEggLogger: true,
  };
  // config.security = {
  //   csrf: false,
  // };
  // config.security.csrf = { enable: false };
  config.net = [
    {
      net_name: 'op',
      net_name_id: 'optimism',
      id: 10,
      //net_url: 'https://optimism-mainnet.infura.io/v3/19882a7e04f9459baff6d6ea076dc74b',
      //websocket_url: 'wss://optimism-mainnet.infura.io/ws/v3/19882a7e04f9459baff6d6ea076dc74b',
      websocket_url: 'wss://optimism-mainnet.infura.io/ws/v3/19882a7e04f9459baff6d6ea076dc74b',
      websocket_url2: 'wss://optimism-mainnet.infura.io/ws/v3/84bec094e99a41589a22d5eeb89f25fc',
      net_url: 'https://opt-mainnet.g.alchemy.com/v2/M8R4EfGoN6PjmTMYIVwS4o2TOmJTAOG9',
      AAVA_Ui_Provider_address: '0x86b0521f92a554057e54B93098BA2A6Aaa2F4ACB',
      AAVA_PoolAddressesProvider_address: '0xa97684ead0e402dC232d5A977953DF7ECBaB3CDb',
      AAVA_Pool_address: '0x794a61358D6845594F94dc1DB02A252b5b4814aD',
      //DO_ARB_ADDRESS: '0xDb4C1dd26189B010CDE1ceE3339653487A34522c',
      DO_ARB_ADDRESS: '0x7Ab612E8e9985afb477BC790b826071494Abb269',
      SushiGraphUrl: 'https://gateway.thegraph.com/api/937f0b7484779c2caeecdfecea0a960e/subgraphs/id/Dr3FkshPgTMMDwxckz3oZdwLxaPcbzZuAbE92i6arYtJ',
      UniswapGraphUrl: 'https://gateway.thegraph.com/api/937f0b7484779c2caeecdfecea0a960e/subgraphs/id/AUpZ47RTWDBpco7YTTffGyRkBJ2i26Ms8dQSkUdxPHGc',
      CoinPriceBase: 'https://api.geckoterminal.com/api/v2',
    },
    {
      net_name: 'sepolia',
      id: 11155111,
      //infura
      //net_url: 'https://sepolia.infura.io/v3/19882a7e04f9459baff6d6ea076dc74b',
      //alchemy
      net_url: 'https://eth-sepolia.g.alchemy.com/v2/M8R4EfGoN6PjmTMYIVwS4o2TOmJTAOG9',
      AAVA_Ui_Provider_address: '0x69529987FA4A075D0C00B0128fa848dc9ebbE9CE',
      AAVA_PoolAddressesProvider_address: '0x012bAC54348C0E635dCAc9D5FB99f06F24136C9A',
      //DO_ARB_ADDRESS: '0xDb4C1dd26189B010CDE1ceE3339653487A34522c',
      DO_ARB_ADDRESS: '0x748df936553f0f690cf2b378c0edc1596b75743a',
    },
  ];
  config.tickSpace = [
    {
      feeTier: 100,
      tickSpace: 1,
    },
    {
      feeTier: 500,
      tickSpace: 10,
    },
    {
      feeTier: 3000,
      tickSpace: 60,
    },
    {
      feeTier: 10000,
      tickSpace: 200,
    },
  ];
  config.BAlANCER_API_ENDPOINT = 'https://api-v3.balancer.fi';
  config.BAlANCER_TEST_API_ENDPOINT = 'https://test-api-v3.balancer.fi';

  /**
   * 单数据库实例
   */
  config.orm = {
    type: 'mysql',
    host: '127.0.0.1',
    port: 3306,
    username: 'root',
    password: 'rootmyfreerds',
    database: 'arb',
    // password: '53df45d94124825b',
    // database: 'arb_v2_v2',
    synchronize: false, // 如果第一次使用，不存在表，有同步的需求可以写 true
    logging: false,
  };
  return config;
};
