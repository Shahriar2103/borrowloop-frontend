import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Items } from './items';

describe('Items', () => {
  let component: Items;
  let fixture: ComponentFixture<Items>;
  let http: HttpTestingController;

  const listings = [
    {
      item_id: 'ITM-00001',
      name: 'Folding Table',
      availability: false
    },
    {
      item_id: 'ITM-00002',
      name: 'Folding Table',
      availability: true
    },
    {
      item_id: 'ITM-00003',
      name: 'Camping Tables',
      availability: true
    },
    {
      item_id: 'ITM-00004',
      name: 'Adjustable Dumbbell',
      availability: true
    },
    {
      item_id: 'ITM-00005',
      name: 'Portable Stove',
      availability: false
    }
  ].map(listing => ({
    category: 'sports_outdoor',
    condition: 'good',
    deposit: 20,
    status: 'active',
    ...listing
  }));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Items],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Items);
    component = fixture.componentInstance;
    fixture.detectChanges();

    http.expectOne('http://127.0.0.1:5000/api/health').flush({
      success: true,
      data: { database: { collections: { items: listings.length } } }
    });

    http.expectOne(request =>
      request.method === 'GET' &&
      request.url === 'http://127.0.0.1:5000/api/items/search' &&
      request.params.get('page') === '1'
    ).flush({
      success: true,
      data: listings,
      meta: { pages: 1 }
    });
  });

  afterEach(() => {
    http.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('matches table and tables at the start of a word', () => {
    component.searchItems('table');

    expect(component.filteredItems.map(group => group.name)).toEqual([
      'Camping Tables',
      'Folding Table'
    ]);
  });

  it('keeps unavailable listings and marks mixed groups as available', () => {
    expect(component.totalListings).toBe(5);
    expect(component.availableCount).toBe(3);

    const table = component.filteredItems.find(
      group => group.name === 'Folding Table'
    );
    expect(table?.available).toBeTrue();
    expect(table?.listings.map(listing => listing.statusLabel)).toEqual([
      'Unavailable',
      'Available'
    ]);

    const stove = component.filteredItems.find(
      group => group.name === 'Portable Stove'
    );
    expect(stove?.available).toBeFalse();
    expect(stove?.listings[0].statusLabel).toBe('Unavailable');
  });
});