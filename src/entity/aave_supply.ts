import { EntityModel } from '@midwayjs/orm';
import { Column, CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@EntityModel('aave_supply')
export class AaveSupply {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'bigint',
  })
  id: number;

  @Column({ type: 'varchar', nullable: true })
  net_name_id: string;

  @Column({ type: 'varchar', nullable: true })
  underlyingAsset: string;

  @Column({ type: 'varchar', nullable: true })
  availableLiquidity: string;

  @Column({ type: 'varchar', nullable: true })
  symbol: string;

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
