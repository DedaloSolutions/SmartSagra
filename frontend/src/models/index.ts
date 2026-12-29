import User from "./user.model";

import Category from "./category.model";
import Plate, { ALLERGENS, Allergen } from "./plate.model";
import Order from "./order.model";
import PlateAmount, { PlateStatus } from "./plate-amount.model";
import KitchenTicket, { KitchenPlate } from "./kitchen-ticket.model";
import Payment from "./payment.model";
import Group from "./group.model";
import Table from "./table.model";
import Settings from "./settings.model";
import Booking, { BookingStatus, Shift } from "./booking.model";
import Report from "./report.model";

export {
    User,

    Category,
    Plate,
    ALLERGENS,
    Allergen,
    Order,
    PlateAmount,
    PlateStatus,
    KitchenTicket,
    KitchenPlate,
    Payment,
    Group,
    Table,
    Settings,
    Booking,
    BookingStatus,
    Shift,
    Report
}