import { Provide } from '@midwayjs/decorator';

@Provide()
export class InnerGraphQlService {
  async fetchData(token0, token1, url) {
    // const url =
    //   'https://gateway.thegraph.com/api/7fa25fa32730361998cb1b6517874559/subgraphs/id/Dr3FkshPgTMMDwxckz3oZdwLxaPcbzZuAbE92i6arYtJ';
    // const options = {
    //   method: 'POST',
    //   headers: { 'content-type': 'application/json' },
    //   body: `{"query":"{ pools(first: 10, where: { token0: "${token0}", token1: "${token1}" })  {token0Price token1Price volumeUSD token0 { decimals symbol name } token1 { decimals symbol name } } }"}`,
    // };
    //const url =
    //sushi
    //'https://gateway.thegraph.com/api/7fa25fa32730361998cb1b6517874559/subgraphs/id/Dr3FkshPgTMMDwxckz3oZdwLxaPcbzZuAbE92i6arYtJ';
    //uniswap
    //'https://gateway.thegraph.com/api/7fa25fa32730361998cb1b6517874559/subgraphs/id/AUpZ47RTWDBpco7YTTffGyRkBJ2i26Ms8dQSkUdxPHGc';
    const query = `
      {
        pools(first: 10, where: { token0: "${token0}", token1: "${token1}" }) {
          id
          feeTier
          token0Price
          token1Price
          totalValueLockedToken0
          totalValueLockedToken1
          volumeUSD
          volumeToken0
          volumeToken1
          token0 {
            id
            decimals
            symbol
            name
          }
          token1 {
            id
            decimals
            symbol
            name
          }
        }
      }`;

    const options = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query }), // 使用 JSON.stringify 来构建请求体
    };
    try {
      const data = await fetch(url, options);
      const json = await data.json();
      return json;
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }
}
