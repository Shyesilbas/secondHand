import i18n from '../../i18n.js';

// Turkish and English copy for the category prefilter screen. Config titles stay as fallbacks.

export const isTurkish = () => !i18n?.language || i18n.language.startsWith('tr');

export const PREFILTER_CATEGORY_COPY_TR = {
  VEHICLE: { label: 'Vasıta', description: 'Otomobil, motosiklet, ticari araç' },
  ELECTRONICS: { label: 'Elektronik', description: 'Telefon, bilgisayar, televizyon' },
  REAL_ESTATE: { label: 'Emlak', description: 'Satılık ve kiralık konut, iş yeri' },
  CLOTHING: { label: 'Giyim', description: 'Kıyafet, ayakkabı, aksesuar' },
  BOOKS: { label: 'Kitap', description: 'Kitap, dergi, basılı yayın' },
  SPORTS: { label: 'Spor', description: 'Spor ekipmanı ve aksesuarları' },
  OTHER: { label: 'Diğer', description: 'Diğer kategoriler ve eşyalar' },
};

export const PREFILTER_CATEGORY_COPY_EN = {
  VEHICLE: { label: 'Vehicles', description: 'Cars, motorcycles, commercial vehicles' },
  ELECTRONICS: { label: 'Electronics', description: 'Phones, computers, televisions' },
  REAL_ESTATE: { label: 'Real Estate', description: 'Properties for sale and rent' },
  CLOTHING: { label: 'Clothing', description: 'Clothing, shoes, accessories' },
  BOOKS: { label: 'Books', description: 'Books, magazines, printed publications' },
  SPORTS: { label: 'Sports', description: 'Sports equipment and accessories' },
  OTHER: { label: 'Other', description: 'Other categories and items' },
};

export const PREFILTER_CATEGORY_COPY = new Proxy(PREFILTER_CATEGORY_COPY_TR, {
  get(target, prop) {
    if (typeof prop === 'string') {
      const copy = isTurkish() ? PREFILTER_CATEGORY_COPY_TR[prop] : PREFILTER_CATEGORY_COPY_EN[prop];
      if (copy) return copy;
    }
    return target[prop];
  },
});

export const PREFILTER_STEP_TITLES_TR = {
  vehicleTypeId: 'Araç tipi',
  brandId: 'Marka',
  bodyType: 'Kasa tipi',
  vehicleModelId: 'Model',
  vehicleGenerationId: 'Kasa / nesil',
  vehicleVersionId: 'Motor',
  vehicleTrimId: 'Donanım paketi',
  electronicTypeId: 'Ürün tipi',
  electronicBrandId: 'Marka',
  electronicModelId: 'Model',
  realEstateCategory: 'Emlak kategorisi',
  realEstateTypeId: 'Emlak tipi',
  adTypeId: 'İlan tipi',
  heatingTypeId: 'Isıtma',
  ownerTypeId: 'Kimden',
  clothingTypeId: 'Giyim tipi',
  audience: 'Kimin için',
  color: 'Renk',
  condition: 'Durum',
  conditionId: 'Durum',
  size: 'Beden',
  bookTypeId: 'Kitap tipi',
  genreId: 'Tür',
  languageId: 'Dil',
  formatId: 'Format',
  disciplineId: 'Spor dalı',
  equipmentTypeId: 'Ekipman tipi',
};

export const PREFILTER_STEP_TITLES_EN = {
  vehicleTypeId: 'Vehicle type',
  brandId: 'Brand',
  bodyType: 'Body type',
  vehicleModelId: 'Model',
  vehicleGenerationId: 'Generation',
  vehicleVersionId: 'Engine',
  vehicleTrimId: 'Trim',
  electronicTypeId: 'Device type',
  electronicBrandId: 'Brand',
  electronicModelId: 'Model',
  realEstateCategory: 'Property category',
  realEstateTypeId: 'Property type',
  adTypeId: 'Listing type',
  heatingTypeId: 'Heating',
  ownerTypeId: 'From',
  clothingTypeId: 'Clothing type',
  audience: 'Audience',
  color: 'Color',
  condition: 'Condition',
  conditionId: 'Condition',
  size: 'Size',
  bookTypeId: 'Book type',
  genreId: 'Genre',
  languageId: 'Language',
  formatId: 'Format',
  disciplineId: 'Sport discipline',
  equipmentTypeId: 'Equipment type',
};

export const PREFILTER_STEP_TITLES = new Proxy(PREFILTER_STEP_TITLES_TR, {
  get(target, prop) {
    if (typeof prop === 'string') {
      const copy = isTurkish() ? PREFILTER_STEP_TITLES_TR[prop] : PREFILTER_STEP_TITLES_EN[prop];
      if (copy) return copy;
    }
    return target[prop];
  },
});

// The same steps asked as a question: the heading of the step's screen.
const PREFILTER_QUESTIONS_TR = {
  vehicleTypeId: 'Ne tür bir araç?',
  brandId: 'Markası ne?',
  bodyType: 'Kasa tipi ne?',
  vehicleModelId: 'Hangi model?',
  vehicleGenerationId: 'Hangi kasa?',
  vehicleVersionId: 'Hangi motor?',
  vehicleTrimId: 'Hangi donanım paketi?',
  electronicTypeId: 'Ne tür bir ürün?',
  electronicBrandId: 'Markası ne?',
  electronicModelId: 'Hangi model?',
  realEstateCategory: 'Ne tür bir mülk?',
  realEstateTypeId: 'Emlak tipi ne?',
  adTypeId: 'Satılık mı, kiralık mı?',
  heatingTypeId: 'Isıtması nasıl?',
  ownerTypeId: 'Kimden?',
  clothingTypeId: 'Ne tür bir ürün?',
  audience: 'Kimin için?',
  color: 'Rengi ne?',
  condition: 'Durumu nasıl?',
  conditionId: 'Durumu nasıl?',
  bookTypeId: 'Ne tür bir kitap?',
  genreId: 'Türü ne?',
  languageId: 'Hangi dilde?',
  formatId: 'Hangi formatta?',
  disciplineId: 'Hangi spor dalı?',
  equipmentTypeId: 'Hangi ekipman?',
};

const PREFILTER_QUESTIONS_EN = {
  vehicleTypeId: 'What kind of vehicle?',
  brandId: 'Which brand?',
  bodyType: 'Which body type?',
  vehicleModelId: 'Which model?',
  vehicleGenerationId: 'Which generation?',
  vehicleVersionId: 'Which engine?',
  vehicleTrimId: 'Which trim?',
  electronicTypeId: 'What kind of device?',
  electronicBrandId: 'Which brand?',
  electronicModelId: 'Which model?',
  realEstateCategory: 'What kind of property?',
  realEstateTypeId: 'Which property type?',
  adTypeId: 'For sale or for rent?',
  heatingTypeId: 'How is it heated?',
  ownerTypeId: 'Listed by whom?',
  clothingTypeId: 'What kind of item?',
  audience: 'Who is it for?',
  color: 'Which color?',
  condition: 'What condition?',
  conditionId: 'What condition?',
  bookTypeId: 'What kind of book?',
  genreId: 'Which genre?',
  languageId: 'Which language?',
  formatId: 'Which format?',
  disciplineId: 'Which sport?',
  equipmentTypeId: 'Which equipment?',
};

export const prefilterQuestion = (key) => (isTurkish() ? PREFILTER_QUESTIONS_TR : PREFILTER_QUESTIONS_EN)[key];
