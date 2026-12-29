import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { EditableImageComponent } from './components/editable-image/editable-image.component';
import { UserAvatarComponent } from './components/user-avatar/user-avatar.component';

import { GetPlatePipe } from './pipes/get-plate/get-plate.pipe';
import { GetPricePipe } from './pipes/get-price/get-price.pipe';
import { GetPlatesByCategoryPipe } from './pipes/get-plates-by-category/get-plates-by-category.pipe';
import { GetPlateImagePipe } from './pipes/get-plate-image/get-plate-image.pipe';
import { GetUserImagePipe } from './pipes/get-user-image/get-user-image.pipe';


@NgModule({
    imports: [
        CommonModule,
        FormsModule,
        IonicModule
    ],
    declarations: [
        EditableImageComponent,
        UserAvatarComponent,

        GetPlatePipe,
        GetPricePipe,
        GetPlatesByCategoryPipe,
        GetPlateImagePipe,
        GetUserImagePipe
    ],
    exports: [
        EditableImageComponent,
        UserAvatarComponent,

        GetPlatePipe,
        GetPricePipe,
        GetPlatesByCategoryPipe,
        GetPlateImagePipe,
        GetUserImagePipe
    ]
})
export class DedaloModule { }
