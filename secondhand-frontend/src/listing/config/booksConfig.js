import i18n from '../../i18n.js';
import GenericListingDetails from '../components/details/GenericListingDetails.jsx';
import { booksService } from '../../books/services/booksService.js';
import { filterConfigs } from '../filters/filterConfigs.js';
import BookEditionPicker from '../../books/components/BookEditionPicker.jsx';
import { bookAttributeQuery } from '../../books/services/bookCatalogQuery.js';
import { hasBookEdition } from '../../books/utils/bookEdition.js';

// While a catalog edition is linked its facts are read-only (BooksEditionSnapshotter copies them again on save).
const catalogLocked = (ctx) => hasBookEdition(ctx);
const hasValue = (key) => (listing) => listing?.[key] != null && listing?.[key] !== '';

export const booksConfig = {
  detailsComponent: GenericListingDetails,
  detailsSchema: {
    title: 'Books Information',
    sections: [
      {
        id: 'basic',
        label: 'Genel',
        title: 'Genel',
        fields: [
          { label: 'Yazar', key: 'author' },
          { label: 'Yayınevi', key: 'publisher', visibleWhen: hasValue('publisher') },
          { label: 'Çevirmen', key: 'translator', visibleWhen: hasValue('translator') },
          { label: 'Kitap tipi', key: 'bookType', enumKey: 'bookTypes' },
          { label: 'Tür', key: 'genre', enumKey: 'bookGenres' },
          { label: 'Dil', key: 'language', enumKey: 'bookLanguages' },
          { label: 'Baskı yılı', key: 'publicationYear' },
          { label: 'Sayfa sayısı', key: 'pageCount' },
          { label: 'Format', key: 'format', enumKey: 'bookFormats' },
          { label: 'Durum', key: 'condition', enumKey: 'bookConditions' },
          { label: 'ISBN', key: 'isbn', visibleWhen: hasValue('isbn') },
          {
            label: 'Kaynak',
            key: 'editionId',
            format: (_listing, v) => (v ? 'Katalogdan doğrulandı' : 'Satıcının girdiği bilgiler'),
          },
        ],
      },
      {
        id: 'condition',
        label: 'Durum',
        title: 'Durum',
        kind: 'attributes',
        definitionsQuery: (listing) => bookAttributeQuery(listing?.bookType?.id),
      },
    ],
  },
  formSchema: {
    initialData: {
      title: '',
      description: '',
      price: '',
      currency: 'TRY',
      quantity: 1,
      author: '',
      bookTypeId: '',
      genreId: '',
      _genreBookTypeId: '',
      languageId: '',
      publicationYear: '',
      pageCount: '',
      formatId: '',
      conditionId: '',
      isbn: '',
      editionId: '',
      publisher: '',
      translator: '',
      attributes: {},
      city: '',
      district: '',
      imageUrl: '',
    },
    steps: [
      {
        id: 1,
        title: 'Basic Information',
        description: 'Set the title, description and price of your listing',
        kind: 'basics',
        showQuantity: true,
      },
      {
        id: 2,
        title: 'Book Specifications',
        description: 'Specify the details of your book',
        kind: 'details',
        sections: [
          {
            id: 'books-catalog',
            kind: 'component',
            component: BookEditionPicker,
            title: 'Katalogda bul',
            description: 'ISBN ya da kitap adıyla ara; bulunan baskının bilgileri otomatik dolar',
          },
          {
            id: 'books-details',
            title: 'Book Details',
            description: 'Book information and features',
            fields: [
              {
                name: 'author',
                label: 'Author',
                type: 'text',
                required: true,
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
              },
              {
                name: 'publisher',
                label: 'Publisher',
                type: 'text',
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
              },
              {
                name: 'translator',
                label: 'Translator',
                type: 'text',
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
              },
              {
                name: 'bookTypeId',
                label: 'Book Type',
                type: 'enum',
                enumKey: 'bookTypes',
                required: true,
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
                // Attribute answers are defined per book type; answers of the previous type would be rejected.
                onChange: ({ value, ctx }) => {
                  ctx.setValue('bookTypeId', value);
                  ctx.setValue('genreId', '');
                  ctx.setValue('attributes', {});
                },
              },
              {
                name: 'genreId',
                label: 'Genre',
                type: 'enum',
                enumKey: 'bookGenres',
                required: true,
                lockedWhen: catalogLocked,
                disabledWhen: (ctx) => !ctx.formData?.bookTypeId || catalogLocked(ctx),
                getOptions: (ctx) =>
                  (ctx.enums?.bookGenres || []).filter(
                    (g) =>
                      !ctx.formData?.bookTypeId || String(g?.bookTypeId ?? '') === String(ctx.formData?.bookTypeId),
                  ),
              },
              {
                name: 'languageId',
                label: 'Language',
                type: 'enum',
                enumKey: 'bookLanguages',
                required: true,
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
              },
              {
                name: 'publicationYear',
                label: 'Publication Year',
                type: 'number',
                required: true,
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
              },
              {
                name: 'pageCount',
                label: 'Page Count',
                type: 'number',
                required: true,
                min: 1,
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
              },
              {
                name: 'formatId',
                label: 'Format',
                type: 'enum',
                enumKey: 'bookFormats',
                required: true,
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
              },
              { name: 'conditionId', label: 'Condition', type: 'enum', enumKey: 'bookConditions', required: true },
              {
                name: 'isbn',
                label: 'ISBN',
                type: 'text',
                placeholder: 'ISBN-10 veya ISBN-13',
                lockedWhen: catalogLocked,
                disabledWhen: catalogLocked,
              },
            ],
          },
          {
            id: 'books-condition',
            kind: 'attributes',
            title: 'Kullanım izleri',
            description: 'Altı çizili sayfalar, notlar; test kitaplarında çözülmüş sayfalar',
            visibleWhen: (ctx) => Boolean(ctx.formData?.bookTypeId),
            definitionsQuery: (ctx) => bookAttributeQuery(ctx.formData?.bookTypeId),
          },
        ],
      },
      { id: 3, title: 'Location', description: 'Set the location of your item', kind: 'mediaLocation' },
    ],
    effects: [
      (ctx) => {
        const genreId = ctx.formData?.genreId;
        if (!genreId) {
          if (ctx.formData?._genreBookTypeId) ctx.setValue('_genreBookTypeId', '');
          return;
        }
        const g = (ctx.enums?.bookGenres || []).find((x) => String(x?.id ?? x?.value ?? '') === String(genreId));
        const next = String(g?.bookTypeId ?? '');
        if (String(ctx.formData?._genreBookTypeId ?? '') !== String(next)) ctx.setValue('_genreBookTypeId', next);
        if (ctx.formData?.bookTypeId && next && String(next) !== String(ctx.formData?.bookTypeId))
          ctx.setValue('genreId', '');
      },
    ],
    customValidators: [
      {
        when: ({ stepId }) => Number(stepId) === 2 || stepId === 'all',
        validate: ({ ctx }) => {
          const errors = {};
          if (
            ctx.formData?.bookTypeId &&
            ctx.formData?.genreId &&
            ctx.formData?._genreBookTypeId &&
            String(ctx.formData._genreBookTypeId) !== String(ctx.formData.bookTypeId)
          ) {
            errors.genreId = i18n.t('form_error_genre_type', 'Seçilen tür bu kitap tipine ait değil.');
          }
          return errors;
        },
      },
    ],
    getTitle: ({ isEdit }) => (isEdit ? 'Edit Books Listing' : 'Create Books Listing'),
    getSubtitle: ({ isEdit }) =>
      isEdit ? 'Update your book listing details' : 'Create your book listing step by step',
    normalizeInitialData: (data) => {
      if (!data) return null;
      return {
        ...data,
        bookTypeId: data?.bookTypeId || data?.bookType?.id || '',
        genreId: data?.genreId || data?.genre?.id || '',
        languageId: data?.languageId || data?.language?.id || '',
        formatId: data?.formatId || data?.format?.id || '',
        conditionId: data?.conditionId || data?.condition?.id || '',
        editionId: data?.editionId || '',
        publisher: data?.publisher || '',
        translator: data?.translator || '',
        attributes: data?.attributes && typeof data.attributes === 'object' ? data.attributes : {},
      };
    },
  },
  service: {
    create: (payload) => booksService.createBooksListing(payload),
    getById: (id) => booksService.getBooksDetails(id),
    update: (id, payload) => booksService.updateBooksListing(id, payload),
  },
  createFlow: {
    subtypeSelector: {
      enumKey: 'bookTypes',
      queryParamKey: 'bookTypeId',
      initialDataKey: 'bookTypeId',
      title: 'Choose book type',
      description: 'Select a type to tailor the form fields.',
      paramKey: 'bookTypeIds',
    },
    preFormSelectors: [
      {
        enumKey: 'bookGenres',
        initialDataKey: 'genreId',
        title: 'Choose genre',
        description: 'Select a genre to tailor the form fields.',
        kind: 'grid',
        dependsOn: ['bookTypeId'],
        paramKey: 'genreIds',
        getOptions: ({ enums, selection }) => {
          const bookTypeId = selection?.bookTypeId;
          const all = enums?.bookGenres || [];
          return all
            .filter((g) => !bookTypeId || String(g?.bookTypeId ?? '') === String(bookTypeId))
            .map((g) => {
              const fullLabel = String(g?.label ?? g?.name ?? '');
              const cleanLabel = fullLabel.includes(' > ') ? fullLabel.split(' > ')[1].trim() : fullLabel;
              return { id: String(g?.id ?? ''), label: cleanLabel };
            })
            .filter((o) => o.id && o.label);
        },
      },
      {
        enumKey: 'bookLanguages',
        initialDataKey: 'languageId',
        title: 'Choose language',
        description: 'Select a language to tailor the form fields.',
        kind: 'grid',
        dependsOn: ['bookTypeId'],
        prefilter: false,
      },
      {
        enumKey: 'bookFormats',
        initialDataKey: 'formatId',
        title: 'Choose format',
        description: 'Select a format to tailor the form fields.',
        kind: 'grid',
        dependsOn: ['bookTypeId'],
        prefilter: false,
      },
      {
        enumKey: 'bookConditions',
        initialDataKey: 'conditionId',
        title: 'Choose condition',
        description: 'Select a condition to tailor the form fields.',
        kind: 'grid',
        dependsOn: ['bookTypeId'],
        prefilter: false,
      },
    ],
  },
  filterConfig: filterConfigs.BOOKS,
  sortOptions: [
    { value: 'author', label: 'Author' },
    { value: 'publicationYear', label: 'Year' },
    { value: 'pageCount', label: 'Page Count' },
    { value: 'genre', label: 'Genre' },
    { value: 'price', label: 'Price' },
    { value: 'createdAt', label: 'Date Added' },
  ],
  defaultFilters: { minYear: 1450, maxYear: new Date().getFullYear() },
};
