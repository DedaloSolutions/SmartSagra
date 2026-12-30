import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';

import { PageHeaderComponent } from './components/page-header/page-header.component';
import { QuantityComponent } from './components/quantity/quantity.component';
import { EmptyComponent } from './components/empty/empty.component';
import { OrderProgressComponent } from './components/order-progress/order-progress.component';
import { OrderChangesComponent } from './components/order-changes/order-changes.component';
import { EditableImageComponent } from './components/editable-image/editable-image.component';
import { LanguageSwitchComponent } from './components/language-switch/language-switch.component';
import { UserAvatarComponent } from './components/user-avatar/user-avatar.component';

import { CollectPaymentComponent } from './components/collect-payment/collect-payment.component';
import { OnlinePaymentComponent } from './components/online-payment/online-payment.component';

import { GetPlatePipe } from './pipes/get-plate/get-plate.pipe';
import { GetPricePipe } from './pipes/get-price/get-price.pipe';
import { GetPlatesByCategoryPipe } from './pipes/get-plates-by-category/get-plates-by-category.pipe';
import { GetPlateImagePipe } from './pipes/get-plate-image/get-plate-image.pipe';
import { GetUserImagePipe } from './pipes/get-user-image/get-user-image.pipe';


@NgModule({
    imports: [
        CommonModule,
        FormsModule,
        IonicModule,
        RouterModule
    ],
    declarations: [
        LanguageSwitchComponent,
        EmptyComponent,
        OrderProgressComponent,
        OrderChangesComponent,
        PageHeaderComponent,
        QuantityComponent,
        EditableImageComponent,
        UserAvatarComponent,
        CollectPaymentComponent,
        OnlinePaymentComponent,

        GetPlatePipe,
        GetPricePipe,
        GetPlatesByCategoryPipe,
        GetPlateImagePipe,
        GetUserImagePipe
    ],
    exports: [
        LanguageSwitchComponent,
        EmptyComponent,
        OrderProgressComponent,
        OrderChangesComponent,
        PageHeaderComponent,
        QuantityComponent,
        EditableImageComponent,
        UserAvatarComponent,
        CollectPaymentComponent,
        OnlinePaymentComponent,

        GetPlatePipe,
        GetPricePipe,
        GetPlatesByCategoryPipe,
        GetPlateImagePipe,
        GetUserImagePipe
    ]
})
export class DedaloModule { }
