import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { WebService } from '../../web-services/web-service';

interface ApiItem {
  item_id: string;
  name: string;
  category: string;
  condition: string;
  deposit: number;
  availability: boolean;
  status: string;
}

interface ItemCard {
  id: string;
  name: string;
  category: string;
  condition: string;
  deposit: number;
  available: boolean;
  status: string;
  statusLabel: string;
  canViewDetails: boolean;
  imageUrl: string | null;
  icon: string;
}

interface ItemGroup extends ItemCard {
  listings: ItemCard[];
  expanded: boolean;
  minDeposit: number;
}

@Component({
  selector: 'app-items',
  standalone: true,
  imports: [],
  templateUrl: './items.html',
  styleUrl: './items.css'
})
export class Items implements OnInit {
  categories: string[] = ['All Items'];
  selectedCategory: string = 'All Items';
  searchTerm: string = '';

  page: number = 1;
  totalPages: number = 1;
  totalItems: number = 0;
  totalListings: number = 0;
  availableCount: number = 0;

  databaseRecordCount: number | null = null;

  isLoading: boolean = false;
  errorMessage: string = '';

  items: ItemCard[] = [];
  groups: ItemGroup[] = [];

  private catalogLoaded: boolean = false;

  constructor(
    private router: Router,
    private webService: WebService
  ) {}

  ngOnInit(): void {
    this.loadDatabaseCount();
    this.loadItems(1);
  }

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
          : this.formatLabel(record.status),
      canViewDetails: record.status === 'active',
      imageUrl: null,
      icon: '📦'
    }));

    this.totalListings = this.items.length;

    this.availableCount = this.items.filter(
      item => item.available
    ).length;

    const grouped = new Map<string, ItemGroup>();

    for (const item of this.items) {
      // Group matching names and categories only.
      // Original IDs, names and listing details are preserved.
      const key = [
        item.category.trim().toLowerCase(),
        item.name.trim().replace(/\s+/g, ' ').toLowerCase()
      ].join(':');

      const existingGroup = grouped.get(key);

      if (existingGroup) {
        existingGroup.listings.push(item);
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

  private get matchingGroups(): ItemGroup[] {
    const search = this.searchTerm.trim().toLowerCase();

    return this.groups.filter(group => {
      const matchesCategory =
        this.selectedCategory === 'All Items' ||
        group.category === this.selectedCategory;

      const matchesSearch =
        group.name.toLowerCase().includes(search) ||
        group.category.toLowerCase().includes(search) ||
        group.listings.some(
          listing => listing.id.toLowerCase().includes(search)
        );

      return matchesCategory && matchesSearch;
    });
  }

  get filteredItems(): ItemGroup[] {
    const start = (this.page - 1) * this.webService.pageSize;

    return this.matchingGroups.slice(
      start,
      start + this.webService.pageSize
    );
  }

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

  toggleGroup(groupId: string): void {
    const group = this.groups.find(
      group => group.id === groupId
    );

    if (group) {
      group.expanded = !group.expanded;
    }
  }

  nextPage(): void {
    if (!this.isLoading && this.page < this.totalPages) {
      this.updatePagination(this.page + 1);
    }
  }

  previousPage(): void {
    if (!this.isLoading && this.page > 1) {
      this.updatePagination(this.page - 1);
    }
  }

  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.updatePagination(1);
  }

  searchItems(value: string): void {
    this.searchTerm = value.trim();
    this.updatePagination(1);
  }

  viewItemDetails(id: string): void {
    const listing = this.items.find(
      item => item.id === id
    );

    if (listing?.canViewDetails) {
      this.router.navigate(['/items', id]);
    }
  }

  onImageError(item: ItemCard): void {
    item.imageUrl = null;
  }

  private loadingFailed(): void {
    this.isLoading = false;
    this.errorMessage =
      'Unable to load listings. Check that the backend is running.';
  }

  private formatLabel(value: string): string {
    return value
      .replace(/[_-]/g, ' ')
      .replace(/\b\w/g, letter => letter.toUpperCase());
  }
}