import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { WebService } from '../../web-services/web-service';
import { getProductPhoto } from '../../data/product-photos';

/** Represents a listing returned by the catalogue API. */
interface ApiItem {
  /** Backend identifier of the item. */
  item_id: string;
  /** Human-readable name of the item or user. */
  name: string;
  /** Category assigned to the listing. */
  category: string;
  /** Reported physical condition of the listed item. */
  condition: string;
  /** Refundable deposit amount associated with the listing. */
  deposit: number;
  /** Availability flag supplied by the backend. */
  availability: boolean;
  /** Current lifecycle status supplied by the backend. */
  status: string;
}

/** Represent a listing formatted for display in the catalogue. */
interface ItemCard {
  /** Identifier of the item or display listing. */
  id: string;
  /** Human-readable name of the item or user. */
  name: string;
  /** Category assigned to the listing. */
  category: string;
  /** Reported physical condition of the listed item. */
  condition: string;
  /** Refundable deposit amount associated with the listing. */
  deposit: number;
  /** Whether the listing is currently available to borrow. */
  available: boolean;
  /** Current lifecycle status supplied by the backend. */
  status: string;
  /** Human-readable label for the listing status. */
  statusLabel: string;
  /** Whether the listing status permits opening its details. */
  canViewDetails: boolean;
  /** Bundled photo URL, or null if no photo is available. */
  imageUrl: string | null;
  /** Fallback icon displayed when a product photo is unavailable. */
  icon: string;
}

/** Groups listings with the same normalised product name and category. */
interface ItemGroup extends ItemCard {
  /** Individual listings represented by this product group. */
  listings: ItemCard[];
  /** Whether the group currently displays its individual listings. */
  expanded: boolean;
  /** Lowest deposit among the individual listings in the group. */
  minDeposit: number;
}

/** Loads, groups, filters and paginates the lending catalogue. */
@Component({
  selector: 'app-items',
  standalone: true,
  imports: [],
  templateUrl: './items.html',
  styleUrl: './items.css'
})
export class Items implements OnInit {
  /** Category labels derived from the loaded catalogue. */
  categories: string[] = ['All Items'];
  /** Category currently applied to catalogue filtering. */
  selectedCategory: string = 'All Items';
  /** Search text used to filter product groups. */
  searchTerm: string = '';

  /** Current one-based page number. */
  page: number = 1;
  /** Number of available pages, with a minimum of one. */
  totalPages: number = 1;
  /** Number of groups matching the current filters. */
  totalItems: number = 0;
  /** Number of individual listings loaded from the API. */
  totalListings: number = 0;
  /** Number of active listings available to borrow. */
  availableCount: number = 0;

  /** Total item records reported by the health endpoint, if known. */
  databaseRecordCount: number | null = null;

  /** Indicates whether a request to the backend is in progress. */
  isLoading: boolean = false;
  /** Error feedback displayed to the user. */
  errorMessage: string = '';

  /** Individual listings mapped to the catalogue display model. */
  items: ItemCard[] = [];
  /** Catalogue listings grouped by normalised name and category. */
  groups: ItemGroup[] = [];

  /** Indicates whether all catalogue pages have been loaded. */
  private catalogLoaded: boolean = false;

  /** Initialises the component or service with its injected Angular dependencies. */
  constructor(
    /** Angular router used to navigate between pages. */
    private router: Router,
    /** HTTP service used to access the BorrowLoop backend. */
    private webService: WebService
  ) {}

  /** Loads the database record count and catalogue on initialisation. */
  ngOnInit(): void {
    this.loadDatabaseCount();
    this.loadItems(1);
  }

  /** Reads the item collection count from the backend health response. */
  private loadDatabaseCount(): void {
    this.webService.getHealth().subscribe({
      next: (response: any) => {
        const count =
          response.data?.database?.collections?.items;

        if (
          response.success &&
          typeof count === 'number'
        ) {
          this.databaseRecordCount = count;
        }
      },

      error: () => {
        this.databaseRecordCount = null;
      }
    });
  }

  /** Loads the catalogue or updates pagination if it is already cached. */
  loadItems(requestedPage: number): void {
    if (this.isLoading) {
      return;
    }

    if (this.catalogLoaded) {
      this.updatePagination(requestedPage);
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.fetchPages(1, []);
  }

  /** Collects API catalogue pages until all listings have been retrieved. */
  private fetchPages(
    apiPage: number,
    collectedItems: ApiItem[]
  ): void {
    this.webService.getItems(apiPage).subscribe({
      next: (response: any) => {
        if (
          !response.success ||
          !Array.isArray(response.data) ||
          !response.meta
        ) {
          this.loadingFailed();
          return;
        }

        const combined: ApiItem[] = [
          ...collectedItems,
          ...response.data
        ];

        if (apiPage < response.meta.pages) {
          this.fetchPages(apiPage + 1, combined);
          return;
        }

        this.prepareCatalog(combined);
        this.catalogLoaded = true;
        this.isLoading = false;
      },

      error: (error: any) => {
        console.error('Failed to load listings:', error);
        this.loadingFailed();
      }
    });
  }

  /** Maps backend records into display models and groups matching products. */
  private prepareCatalog(records: ApiItem[]): void {
    this.items = records.map((record): ItemCard => ({
      id: record.item_id,

      name: record.name,

      category: this.formatLabel(record.category),

      condition: this.formatLabel(record.condition),

      deposit: record.deposit,

      available:
        record.status === 'active' &&
        record.availability === true,

      status: record.status,

      statusLabel:
        record.status === 'active' && record.availability
          ? 'Available'
          : record.status === 'active'
            ? 'Unavailable'
            : this.formatLabel(record.status),

      canViewDetails: record.status === 'active',

      imageUrl: getProductPhoto(record.name),

      icon: '📦'
    }));

    this.totalListings = this.items.length;

    this.availableCount = this.items.filter(
      item => item.available
    ).length;

    const grouped = new Map<string, ItemGroup>();

    for (const item of this.items) {
      const key = [
        item.category.trim().toLowerCase(),
        item.name.trim().replace(/\s+/g, ' ').toLowerCase()
      ].join(':');

      const existingGroup = grouped.get(key);

      if (existingGroup) {
        existingGroup.listings.push(item);

        if (item.available) {
          existingGroup.available = true;
        }

        existingGroup.minDeposit = Math.min(
          existingGroup.minDeposit,
          item.deposit
        );
      } else {
        grouped.set(key, {
          ...item,
          listings: [item],
          expanded: false,
          minDeposit: item.deposit
        });
      }
    }

    this.groups = [...grouped.values()].sort(
      (a, b) => a.name.localeCompare(b.name)
    );

    this.categories = [
      'All Items',
      ...new Set(
        this.items
          .map(item => item.category)
          .sort((a, b) => a.localeCompare(b))
      )
    ];

    this.selectedCategory = 'All Items';
    this.searchTerm = '';

    this.updatePagination(1);
  }

  /** Returns groups matching the selected category and search terms. */
  private get matchingGroups(): ItemGroup[] {
    const search = this.searchTerm.trim().toLowerCase();
    const searchWords = search.split(/\s+/).filter(Boolean);

    return this.groups.filter(group => {
      const matchesCategory =
        this.selectedCategory === 'All Items' ||
        group.category === this.selectedCategory;

      const words = `${group.name} ${group.category}`
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u);

      const matchesSearch =
        searchWords.every(term => words.some(word => word.startsWith(term))) ||
        group.listings.some(
          listing => listing.id.toLowerCase().includes(search)
        );

      return matchesCategory && matchesSearch;
    });
  }

  /** Returns the current page of matching catalogue groups. */
  get filteredItems(): ItemGroup[] {
    const start = (this.page - 1) * this.webService.pageSize;

    return this.matchingGroups.slice(
      start,
      start + this.webService.pageSize
    );
  }

  /** Recalculates matching counts and clamps the requested page to valid bounds. */
  private updatePagination(requestedPage: number): void {
    this.totalItems = this.matchingGroups.length;

    this.totalPages = Math.max(
      1,
      Math.ceil(this.totalItems / this.webService.pageSize)
    );

    this.page = Math.min(
      Math.max(1, requestedPage),
      this.totalPages
    );
  }

  /** Expands or collapses the individual listings within the selected product group. */
  toggleGroup(groupId: string): void {
    const group = this.groups.find(
      group => group.id === groupId
    );

    if (group) {
      group.expanded = !group.expanded;
    }
  }

  /** Moves to the next page when another page is available. */
  nextPage(): void {
    if (!this.isLoading && this.page < this.totalPages) {
      this.updatePagination(this.page + 1);
    }
  }

  /** Moves to the preceding page when one exists. */
  previousPage(): void {
    if (!this.isLoading && this.page > 1) {
      this.updatePagination(this.page - 1);
    }
  }

  /** Applies a category filter and returns to the first page. */
  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.updatePagination(1);
  }

  /** Updates the search term and returns to the first page. */
  searchItems(value: string): void {
    this.searchTerm = value.trim();
    this.updatePagination(1);
  }

  /** Navigates to the selected listing when its status permits viewing. */
  viewItemDetails(id: string): void {
    const listing = this.items.find(
      item => item.id === id
    );

    if (listing?.canViewDetails) {
      this.router.navigate(['/items', id]);
    }
  }

  /** Clears the failed photo URL so a fallback can be displayed. */
  onImageError(item: ItemCard): void {
    item.imageUrl = null;
  }

  /** Ends catalogue loading and displays a backend connection error. */
  private loadingFailed(): void {
    this.isLoading = false;
    this.errorMessage =
      'Unable to load listings. Check that the backend is running.';
  }

  /** Converts underscored or hyphenated labels into title case. */
  private formatLabel(value: string): string {
    return value
      .replace(/[_-]/g, ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase());
  }
}