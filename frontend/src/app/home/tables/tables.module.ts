import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { TablesPageRoutingModule } from './tables-routing.module';

import { TablesPage } from './tables.page';

import { ContextMenuComponent } from './components/context-menu/context-menu.component';
import { TableContainerComponent } from './components/table-container/table-container.component';
import { TableComponent } from './components/table/table.component';

import { DraggableDirective } from './directives/draggable/draggable.directive';
import { ResizableDirective } from './directives/resizable/resizable.directive';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    TablesPageRoutingModule
  ],
  declarations: [
    TablesPage,

    ContextMenuComponent,
    TableContainerComponent,
    TableComponent,

    DraggableDirective,
    ResizableDirective
  ]
})
export class TablesPageModule {}
