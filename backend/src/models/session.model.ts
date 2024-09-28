import { BaseEntity, Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from "typeorm";
import User from "./user.model";
import Device from "./device.model";

@Entity()
export default class Session extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column({ unique: true })
    token: string

    @Column()
    agent: string

    @Column()
    ip: string;

    @CreateDateColumn({ type: 'timestamp' })
    createdAt: Date;

    @CreateDateColumn({ type: 'timestamp' })
    lastUsedAt: Date;

    @Column({ type: 'timestamp', default: null })
    logoutAt: Date | null;


    @Column()
    userId: number;
    
    @ManyToOne(() => User, (user) => user.sessions)
    @JoinColumn({ name: 'userId' })
    user: User;


    @Column()
    deviceUuid: string;

    @ManyToOne(() => Device, (device) => device.sessions)
    @JoinColumn({ name: 'deviceUuid' })
    device: Device;
}