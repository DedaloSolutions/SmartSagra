import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { TablePageRoutingModule } from './table-routing.module';

import { TablePage } from './table.page';
import { BottomSliderComponent } from './bottom-slider/bottom-slider.component';
import { ColorPickerComponent } from './color-picker/color-picker.component';
import { ToCollectionPipe } from './to-collection/to-collection.pipe';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    TablePageRoutingModule
  ],
  declarations: [
    TablePage,
    BottomSliderComponent,
    ColorPickerComponent,
    
    ToCollectionPipe
  ]
})
export class TablePageModule {}
