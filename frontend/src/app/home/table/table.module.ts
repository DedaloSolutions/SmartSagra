import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { DedaloModule } from 'src/custom/dedalo.module';

import { TablePageRoutingModule } from './table-routing.module';

import { TablePage } from './table.page';
import { ColorPickerComponent } from './components/color-picker/color-picker.component';
import { ReplacePlateComponent } from './components/replace-plate/replace-plate.component';
import { CheckboxComponent } from './components/checkbox/checkbox.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    DedaloModule,
    TablePageRoutingModule
  ],
  declarations: [
    TablePage,
    ColorPickerComponent,
    ReplacePlateComponent,
    CheckboxComponent
  ]
})
export class TablePageModule {}
