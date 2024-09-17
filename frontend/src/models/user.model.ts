import Profile from "./profile.model";

type Roles = 'Operator' | 'Patient' | 'Administrator' | 'SupportCardioTO';

export default interface User<T extends Roles = Roles> {
    id: number,
    role: T,
    profile: Profile,
    createdAt: Date
}