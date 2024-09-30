type Roles = 'User' | 'Waiter' | 'Cashier' | 'Receptionist';

export default interface User<T extends Roles = Roles> {
    id: number,
    name: string,
    surname: string,
    email: string,
    role: T
}