import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { UsersPageRoutingModule } from './users-routing.module';
import { DedaloModule } from 'src/custom/dedalo.module';

import { UsersPage } from './users.page';
import { UserFormComponent } from './components/user-form/user-form.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    DedaloModule,
    UsersPageRoutingModule
  ],
  declarations: [
    UsersPage,
    UserFormComponent
  ]
})
export class UsersPageModule {}
