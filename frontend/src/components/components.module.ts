import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { AvatarComponent } from './avatar/avatar.component';
import { UserAvatarComponent } from './user-avatar/user-avatar.component';


@NgModule({
    imports: [
        CommonModule,
        FormsModule,
        IonicModule
    ],
    declarations: [
        AvatarComponent,
        UserAvatarComponent
    ],
    exports: [
        AvatarComponent,
        UserAvatarComponent
    ]
})
export class ComponentsModule { }
