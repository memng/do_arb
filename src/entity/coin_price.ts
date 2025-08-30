import { EntityModel } from '@midwayjs/orm';
import { Column, CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@EntityModel('coin_price')
export class CoinPrice {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'bigint',
  })
  id: number;

  @Column({ type: 'varchar', nullable: true })
  net_name_id: string;

  @Column({ type: 'varchar', nullable: true })
  address: string;

  @Column({ type: 'decimal', nullable: true })
  price: string;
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
