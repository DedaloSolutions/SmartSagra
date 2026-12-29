type Roles = 'User' | 'Waiter' | 'Cashier' | 'Receptionist' | 'Cook' | 'Administrator';

export default interface User<T extends Roles = Roles> {
    id: number,
    name: string,
    surname: string,
    email: string,
    role: T
}