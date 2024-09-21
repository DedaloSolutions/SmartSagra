import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { TablePageRoutingModule } from './table-routing.module';

import { TablePage } from './table.page';
import { BottomSliderComponent } from './components/bottom-slider/bottom-slider.component';
import { ColorPickerComponent } from './components/color-picker/color-picker.component';

import { ToCollectionPipe } from './pipes/to-collection/to-collection.pipe';
import { CheckboxComponent } from './components/checkbox/checkbox.component';

import { AutogrowDirective } from './directives/autogrow/autogrow.directive';
import { HideDirective } from './directives/hide/hide.directive';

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
    CheckboxComponent,

    ToCollectionPipe,

    AutogrowDirective,
    HideDirective
  ]
})
export class TablePageModule {}
