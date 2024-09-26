import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AvatarComponent } from './components/avatar/avatar.component';
import { UserAvatarComponent } from './components/user-avatar/user-avatar.component';

import { GetPlatePipe } from './pipes/get-plate/get-plate.pipe';
import { GetPricePipe } from './pipes/get-price/get-price.pipe';
import { GetPlatesByCategoryPipe } from './pipes/get-plates-by-category/get-plates-by-category.pipe';


@NgModule({
    imports: [
        CommonModule,
        FormsModule,
        IonicModule
    ],
    declarations: [
        AvatarComponent,
        UserAvatarComponent,

        GetPlatePipe,
        GetPricePipe,
        GetPlatesByCategoryPipe
    ],
    exports: [
        AvatarComponent,
        UserAvatarComponent,

        GetPlatePipe,
        GetPricePipe,
        GetPlatesByCategoryPipe
    ]
})
export class DedaloModule { }
