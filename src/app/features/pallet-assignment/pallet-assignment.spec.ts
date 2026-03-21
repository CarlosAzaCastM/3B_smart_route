import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PalletAssignment } from './pallet-assignment';

describe('PalletAssignment', () => {
  let component: PalletAssignment;
  let fixture: ComponentFixture<PalletAssignment>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PalletAssignment]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PalletAssignment);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
