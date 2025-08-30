import { EntityModel } from '@midwayjs/orm';
import { Column, CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@EntityModel('pool_swap_event')
export class PoolSwapEvent {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'bigint',
  })
  id: number;

  @Column({ type: 'bigint', nullable: true })
  pool_id: number;

  @Column({ type: 'varchar', nullable: true })
  sqrtPriceX96: string;

  @Column({ type: 'varchar', nullable: true })
  liquidity: string;

  @Column({ type: 'int', nullable: true })
  tick: number;

  @CreateDateColumn({
    type: 'datetime',
    comment: '创建时间',
  })
  create_time: Date;

  @UpdateDateColumn({
    type: 'datetime',
    comment: '最后一次修改时间',
  })
  update_time: Date;
}
