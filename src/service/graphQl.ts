import { Provide } from '@midwayjs/decorator';

@Provide()
export class GraphQlService {
  async fetchData(url) {
    //const url =
    //'https://gateway.thegraph.com/api/7fa25fa32730361998cb1b6517874559/subgraphs/id/Cghf4LfVqPiFw6fp6Y5X5Ubc8UpmUhSfJL82zwiBFLaj';
    //uniswap
    //'https://gateway.thegraph.com/api/7fa25fa32730361998cb1b6517874559/subgraphs/id/AUpZ47RTWDBpco7YTTffGyRkBJ2i26Ms8dQSkUdxPHGc';
    //sushi
    //'https://gateway.thegraph.com/api/7fa25fa32730361998cb1b6517874559/subgraphs/id/Dr3FkshPgTMMDwxckz3oZdwLxaPcbzZuAbE92i6arYtJ';
    const options = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"query":"{ pools(first: 20, orderBy: volumeUSD, orderDirection: desc) {id feeTier token0Price token1Price totalValueLockedToken0 totalValueLockedToken1 volumeUSD volumeToken0 volumeToken1 token0 {id decimals symbol name } token1 {id decimals symbol name } } }"}',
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
