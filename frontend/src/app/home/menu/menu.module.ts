import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { DedaloModule } from 'src/custom/dedalo.module';

import { MenuPageRoutingModule } from './menu-routing.module';

import { MenuPage } from './menu.page';
import { PlateFormComponent } from './components/plate-form/plate-form.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    MenuPageRoutingModule,
    DedaloModule
  ],
  declarations: [
    MenuPage,
    PlateFormComponent
  ]
})
export class MenuPageModule {}
