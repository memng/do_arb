import { EntityModel } from '@midwayjs/orm';
import { Column, CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@EntityModel('pool_monitor')
export class PoolMonitor {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'bigint',
  })
  id: number;

  @Column({ type: 'json', nullable: true })
  token0: {
    id: string;
    decimals: number;
    symbol: string;
    name: string;
  };

  @Column({ type: 'json', nullable: true })
  token1: {
    id: string;
    decimals: number;
    symbol: string;
    name: string;
  };

  @Column({ type: 'int', comment: '手续费', nullable: true })
  feeTier: number;

  @Column({ type: 'varchar', nullable: true })
  chain_name_id: string;

  @Column({ type: 'varchar', nullable: true })
  belong_to: string;

  @Column({ type: 'varchar', comment: '池子合约地址', nullable: true })
  address: string;

  @Column({ type: 'int', nullable: true })
  valid_flag: number;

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
