import i18n from '../../i18n.js';
import GenericListingDetails from '../components/details/GenericListingDetails.jsx';
import { vehicleService } from '../../vehicle/services/vehicleService.js';
import { VehicleCreateRequestDTO } from '../../vehicle/vehicles.js';
import { filterConfigs } from '../filters/filterConfigs.js';
import { vehicleAttributeQuery } from '../../vehicle/services/vehicleAttributeQuery.js';
import {
  applyGenerationBodyDefaults,
  applyGenerationCatalogDefaults,
  catalogLockedHint,
  bodyTypeOptions,
  brandIdsForType,
  clearVehicleHierarchy,
  filterModels,
  findGeneration,
  generationsForModel,
  isCatalogLocked,
  isVehicleFieldVisible,
  ruledByVehicleType,
  showGenerationFields,
  showTrimFields,
  showVersionFields,
  syncCatalogVersion,
  toLookupOptions,
  toModelOptions,
  trimsForGeneration,
  versionsForGeneration,
  versionYearRange,
} from '../../vehicle/utils/vehicleCatalogUtils.js';
import { formatNumber } from '../../common/utils/locale.js';

const resetFromType = ({ ctx }) => {
  clearVehicleHierarchy(ctx.setValue, 'type');
  // Attributes are defined per vehicle type; answers of the previous type would be rejected.
  ctx.setValue('attributes', {});
};

const resetFromBrand = ({ ctx }) => {
  clearVehicleHierarchy(ctx.setValue, 'brand');
};

const resetFromModel = ({ ctx }) => {
  clearVehicleHierarchy(ctx.setValue, 'model');
};

const syncModelBrandType = ({ value, ctx }) => {
  ctx.setValue('vehicleModelId', value);
  resetFromModel({ ctx });
  const m = (ctx.enums?.vehicleModels || []).find((x) => String(x?.id ?? '') === String(value || ''));
  if (!m) return;
  const modelBrandId = String(m?.brandId ?? m?.brand_id ?? '');
  const modelTypeId = String(m?.typeId ?? m?.type_id ?? '');
  if (modelBrandId) ctx.setValue('_modelBrandId', modelBrandId);
  if (modelTypeId) ctx.setValue('_modelTypeId', modelTypeId);
  if (modelBrandId && String(ctx.formData?.brandId ?? '') !== modelBrandId) {
    ctx.setValue('brandId', modelBrandId);
  }
  if (modelTypeId && String(ctx.formData?.vehicleTypeId ?? '') !== modelTypeId) {
    ctx.setValue('vehicleTypeId', modelTypeId);
  }
};

const lockable = (name) => ({
  disabledWhen: (ctx) => isCatalogLocked(ctx, name),
  lockedWhen: (ctx) => isCatalogLocked(ctx, name),
  getDescription: (ctx) => catalogLockedHint(ctx, name),
});

export const vehicleConfig = {
  detailsComponent: GenericListingDetails,
  detailsSchema: {
    title: 'Vehicle Information',
    sections: [
      {
        id: 'basic',
        label: 'Basic',
        title: 'Basic',
        fields: [
          { label: 'Brand', key: 'brand', enumKey: 'carBrands' },
          { label: 'Model', key: 'model' },
          { label: 'Generation', key: 'generation', enumKey: 'vehicleGenerations' },
          { label: 'Year', key: 'year' },
          { label: 'Color', key: 'color', enumKey: 'colors' },
        ],
      },
      {
        id: 'mechanical',
        label: 'Mechanical',
        title: 'Mechanical',
        fields: [
          { label: 'Engine Variant', key: 'vehicleVersion', enumKey: 'vehicleVersions' },
          { label: 'Trim Package', key: 'trim', enumKey: 'vehicleTrims' },
          { label: 'Gear Type', key: 'gearbox', enumKey: 'gearTypes' },
          { label: 'Fuel Type', key: 'fuelType', enumKey: 'fuelTypes' },
          { label: 'Horse Power', key: 'horsePower', format: (_listing, v) => (v ? `${v} HP` : null) },
          { label: 'Engine Capacity', key: 'engineCapacity', format: (_listing, v) => (v ? `${v} cc` : null) },
          { label: 'Drivetrain', key: 'drivetrain', enumKey: 'drivetrains' },
          { label: 'Body Type', key: 'bodyType', enumKey: 'bodyTypes' },
          { label: 'Door', key: 'doors', enumKey: 'doors' },
          { label: 'Seat Count', key: 'seatCount', enumKey: 'seatCounts' },
        ],
      },
      {
        id: 'usage',
        label: 'Usage',
        title: 'Usage',
        fields: [
          { label: 'Kilometer', key: 'mileage', format: (_listing, v) => (v ? `${formatNumber(v)} km` : null) },
          { label: 'Fuel Consumption', key: 'fuelConsumption', format: (_listing, v) => (v ? `${v} L/100km` : null) },
          { label: 'Kilometers/Liter', key: 'kilometersPerLiter', format: (_listing, v) => (v ? `${v} km/L` : null) },
          { label: 'Wheels', key: 'wheels', format: (_listing, v) => (v ? `${v}"` : null) },
        ],
      },
      {
        id: 'condition',
        label: 'Durum',
        title: 'Durum',
        kind: 'attributes',
        definitionsQuery: (listing) => vehicleAttributeQuery(listing?.vehicleType?.id),
      },
      {
        id: 'history',
        label: 'History',
        title: 'History',
        fields: [
          { label: 'Accident History', key: 'accidentHistory' },
          { label: 'Accident Details', key: 'accidentDetails' },
          { label: 'Inspection Valid Until', key: 'inspectionValidUntil' },
        ],
      },
      {
        id: 'extras',
        label: 'Extras',
        title: 'Extras',
        fields: [{ label: 'Open To Swap', key: 'swap' }],
      },
    ],
  },
  formSchema: {
    initialData: {
      attributes: {},
      ...VehicleCreateRequestDTO,
      title: '',
      description: '',
      price: '',
      year: '',
      mileage: '',
      engineCapacity: '',
      wheels: '',
      fuelCapacity: '',
      fuelConsumption: '',
      horsePower: '',
      kilometersPerLiter: '',
      vehicleGenerationId: '',
      vehicleVersionId: '',
      vehicleTrimId: '',
    },
    steps: [
      {
        id: 1,
        title: 'Basic Information',
        description: 'Set the title, description and price of your listing',
        kind: 'basics',
        showQuantity: false,
      },
      {
        id: 2,
        title: 'Vehicle Specifications',
        description: 'Specify the technical details of your vehicle',
        kind: 'details',
        sections: [
          {
            id: 'vehicle-basic',
            title: 'Basic Information',
            description: 'Brand, model and basic features of the vehicle',
            fields: [
              {
                name: 'vehicleTypeId',
                label: 'Vehicle Type',
                type: 'enum',
                enumKey: 'vehicleTypes',
                required: true,
                onChange: ({ value, ctx }) => {
                  ctx.setValue('vehicleTypeId', value);
                  resetFromType({ ctx });
                },
              },
              {
                name: 'brandId',
                label: 'Brand',
                type: 'enum',
                enumKey: 'carBrands',
                required: true,
                getOptions: (ctx) => {
                  const allBrands = ctx.enums?.carBrands || [];
                  const typeId = ctx.formData?.vehicleTypeId;
                  if (!typeId) return allBrands;
                  const ids = brandIdsForType(ctx.enums?.vehicleModels || [], typeId);
                  if (ids.size === 0) return allBrands;
                  const filtered = allBrands.filter((b) => ids.has(String(b?.id ?? '')));
                  return filtered.length > 0 ? filtered : allBrands;
                },
                onChange: ({ value, ctx }) => {
                  ctx.setValue('brandId', value);
                  resetFromBrand({ ctx });
                },
              },
              {
                name: 'vehicleModelId',
                label: 'Model',
                type: 'searchable',
                enumKey: 'vehicleModels',
                required: true,
                disabledWhen: (ctx) => !ctx.formData?.vehicleTypeId || !ctx.formData?.brandId,
                getOptions: (ctx) =>
                  toModelOptions(
                    filterModels(ctx.enums?.vehicleModels || [], {
                      typeId: ctx.formData?.vehicleTypeId,
                      brandId: ctx.formData?.brandId,
                    }),
                  ),
                onChange: syncModelBrandType,
              },
              {
                name: 'vehicleGenerationId',
                label: 'Generation / Kasa',
                type: 'enum',
                enumKey: 'vehicleGenerations',
                requiredWhen: (ctx) => showGenerationFields(ctx),
                visibleWhen: showGenerationFields,
                disabledWhen: (ctx) => !ctx.formData?.vehicleModelId,
                getOptions: (ctx) => toLookupOptions(generationsForModel(ctx.enums, ctx.formData?.vehicleModelId)),
                onChange: ({ value, ctx }) => {
                  ctx.setValue('vehicleGenerationId', value);
                  ctx.setValue('vehicleVersionId', '');
                  ctx.setValue('vehicleTrimId', '');
                  const gen = findGeneration(ctx.enums, value);
                  applyGenerationCatalogDefaults(gen, ctx.setValue, ctx.formData?.year);
                  applyGenerationBodyDefaults(gen, ctx.setValue);
                },
              },
              {
                name: 'vehicleVersionId',
                label: 'Engine / Motor',
                type: 'enum',
                enumKey: 'vehicleVersions',
                requiredWhen: (ctx) => showVersionFields(ctx),
                visibleWhen: showVersionFields,
                disabledWhen: (ctx) => !ctx.formData?.vehicleGenerationId,
                getOptions: (ctx) =>
                  toLookupOptions(versionsForGeneration(ctx.enums, ctx.formData?.vehicleGenerationId)),
              },
              {
                name: 'vehicleTrimId',
                label: 'Trim / Donanım',
                type: 'enum',
                enumKey: 'vehicleTrims',
                visibleWhen: showTrimFields,
                disabledWhen: (ctx) => !ctx.formData?.vehicleGenerationId,
                getOptions: (ctx) => toLookupOptions(trimsForGeneration(ctx.enums, ctx.formData?.vehicleGenerationId)),
              },
              {
                name: 'year',
                label: 'Year',
                type: 'number',
                required: true,
                min: 1950,
                max: new Date().getFullYear() + 1,
              },
              {
                name: 'fuelType',
                label: 'Fuel Type',
                type: 'enum',
                enumKey: 'fuelTypes',
                ...lockable('fuelType'),
                ...ruledByVehicleType('fuelType'),
              },
              { name: 'color', label: 'Color', type: 'enum', enumKey: 'colors' },
              {
                name: 'doors',
                label: 'Door Count',
                type: 'enum',
                enumKey: 'doors',
                ...lockable('doors'),
                ...ruledByVehicleType('doors'),
              },
              {
                name: 'gearbox',
                label: 'Gearbox',
                type: 'enum',
                enumKey: 'gearTypes',
                ...lockable('gearbox'),
                ...ruledByVehicleType('gearbox'),
              },
              {
                name: 'seatCount',
                label: 'Seat Count',
                type: 'enum',
                enumKey: 'seatCounts',
                ...lockable('seatCount'),
                ...ruledByVehicleType('seatCount'),
              },
              {
                name: 'drivetrain',
                label: 'Drivetrain',
                type: 'enum',
                enumKey: 'drivetrains',
                ...lockable('drivetrain'),
                ...ruledByVehicleType('drivetrain'),
              },
              {
                name: 'bodyType',
                label: 'Body Type',
                type: 'enum',
                enumKey: 'bodyTypes',
                getOptions: (ctx) => bodyTypeOptions(ctx),
                ...lockable('bodyType'),
                ...ruledByVehicleType('bodyType'),
              },
            ],
          },
          {
            id: 'vehicle-tech',
            title: 'Technical Specifications',
            description: 'Engine, performance and other technical details',
            fields: [
              {
                name: 'mileage',
                label: 'Kilometer (km)',
                type: 'number',
                ...ruledByVehicleType('mileage'),
              },
              {
                name: 'engineCapacity',
                label: 'Engine Capacity (cc)',
                type: 'number',
                ...lockable('engineCapacity'),
                ...ruledByVehicleType('engineCapacity'),
              },
              {
                name: 'horsePower',
                label: 'Horse Power',
                type: 'number',
                ...lockable('horsePower'),
                ...ruledByVehicleType('horsePower'),
              },
              { name: 'wheels', label: 'Wheel Size (inch)', type: 'number', ...ruledByVehicleType('wheels') },
              {
                name: 'fuelCapacity',
                label: 'Fuel Capacity (L)',
                type: 'number',
                ...ruledByVehicleType('fuelCapacity'),
              },
              {
                name: 'fuelConsumption',
                label: 'Fuel Consumption (L/100km)',
                type: 'number',
                ...ruledByVehicleType('fuelConsumption'),
              },
              {
                name: 'inspectionValidUntil',
                label: 'Inspection Valid Until',
                type: 'date',
                ...ruledByVehicleType('inspectionValidUntil'),
              },
            ],
          },
          {
            id: 'vehicle-condition',
            kind: 'attributes',
            title: 'Durum ve geçmiş',
            description: 'Tramer, boya/değişen ve diğer bilgiler; boş bıraktıkların ilanda görünmez',
            visibleWhen: (ctx) => Boolean(ctx.formData?.vehicleTypeId),
            definitionsQuery: (ctx) => vehicleAttributeQuery(ctx.formData?.vehicleTypeId),
          },
          {
            id: 'vehicle-extras',
            title: 'Additional Information',
            description: 'Accident history and swap status',
            fields: [
              { name: 'accidentHistory', label: 'This vehicle has accident history', type: 'toggle' },
              {
                name: 'accidentDetails',
                label: 'Accident Details',
                type: 'textarea',
                rows: 3,
                placeholder: 'Describe the accident or damage details...',
                fullWidth: true,
                visibleWhen: (ctx) => Boolean(ctx.formData?.accidentHistory),
              },
              { name: 'swap', label: 'Open To Swap', description: 'Check if you are willing to swap', type: 'toggle' },
            ],
          },
        ],
      },
      { id: 3, title: 'Location', description: 'Set the location of your item', kind: 'mediaLocation' },
    ],
    derivedFields: [
      { sourceField: 'vehicleTypeId', enumKey: 'vehicleTypes', targetField: '_vehicleTypeName', uppercase: true },
    ],
    effects: [
      (ctx) => {
        const mId = ctx.formData?.vehicleModelId;
        if (!mId) return;
        const m = (ctx.enums?.vehicleModels || []).find((x) => String(x?.id ?? '') === String(mId));
        if (!m) return;
        const modelBrandId = String(m?.brandId ?? m?.brand_id ?? '');
        const modelTypeId = String(m?.typeId ?? m?.type_id ?? '');
        if (modelBrandId && String(ctx.formData?._modelBrandId ?? '') !== modelBrandId) {
          ctx.setValue('_modelBrandId', modelBrandId);
        }
        if (modelTypeId && String(ctx.formData?._modelTypeId ?? '') !== modelTypeId) {
          ctx.setValue('_modelTypeId', modelTypeId);
        }
      },
      syncCatalogVersion,
    ],
    customValidators: [
      {
        when: ({ stepId }) => Number(stepId) === 2 || stepId === 'all',
        validate: ({ ctx }) => {
          const errors = {};
          const modelId = ctx.formData?.vehicleModelId;
          const typeId = ctx.formData?.vehicleTypeId;
          const brandId = ctx.formData?.brandId;
          const modelTypeId = ctx.formData?._modelTypeId;
          const modelBrandId = ctx.formData?._modelBrandId;

          if (modelId && typeId && modelTypeId && String(modelTypeId) !== String(typeId)) {
            errors.vehicleModelId = i18n.t('form_error_model_type', 'Seçilen model bu araç tipine ait değil.');
          }
          if (modelId && brandId && modelBrandId && String(modelBrandId) !== String(brandId)) {
            errors.vehicleModelId = i18n.t('form_error_model_brand', 'Seçilen model bu markaya ait değil.');
          }
          if (showGenerationFields(ctx) && !ctx.formData?.vehicleGenerationId) {
            errors.vehicleGenerationId = i18n.t('form_error_generation_required', 'Kasa / nesil seç.');
          }
          if (showVersionFields(ctx) && !ctx.formData?.vehicleVersionId) {
            errors.vehicleVersionId = i18n.t('form_error_version_required', 'Motor seçeneği seç.');
          }
          const range = versionYearRange(ctx);
          const year = parseInt(ctx.formData?.year, 10);
          if (
            range &&
            Number.isFinite(year) &&
            ((range.from != null && year < range.from) || (range.to != null && year > range.to))
          ) {
            errors.year = i18n.t('form_error_year_range', {
              defaultValue: 'Bu motor {{from}} - {{to}} yılları arasında satıldı.',
              from: range.from ?? '?',
              to: range.to ?? i18n.t('form_error_year_today', 'bugün'),
            });
          }
          return errors;
        },
      },
    ],
    getTitle: ({ isEdit }) => (isEdit ? 'Edit Vehicle Listing' : 'Create Vehicle Listing'),
    getSubtitle: ({ isEdit }) =>
      isEdit ? 'Update your vehicle listing details' : 'Create your vehicle listing step by step',
    normalizeInitialData: (data) => {
      if (!data) return null;
      return {
        ...data,
        brandId: data?.brandId || data?.brand?.id || '',
        vehicleModelId: data?.vehicleModelId || data?.model?.id || '',
        vehicleTypeId: data?.vehicleTypeId || data?.vehicleType?.id || '',
        vehicleGenerationId: data?.vehicleGenerationId || data?.generation?.id || '',
        vehicleVersionId: data?.vehicleVersionId || data?.vehicleVersion?.id || '',
        vehicleTrimId: data?.vehicleTrimId || data?.trim?.id || '',
        attributes: data?.attributes && typeof data.attributes === 'object' ? data.attributes : {},
      };
    },
  },
  service: {
    create: (payload) => vehicleService.createVehicleListing(payload),
    getById: (id) => vehicleService.getVehicleById(id),
    update: (id, payload) => vehicleService.updateVehicleListing(id, payload),
  },
  createFlow: {
    subtypeSelector: {
      enumKey: 'vehicleTypes',
      queryParamKey: 'vehicleTypeId',
      initialDataKey: 'vehicleTypeId',
      title: 'Choose vehicle type',
      description: 'Select a type to tailor the form fields.',
      paramKey: 'vehicleTypeIds',
    },
    preFormSelectors: [
      {
        enumKey: 'carBrands',
        initialDataKey: 'brandId',
        title: 'Choose brand',
        description: 'Select a brand to narrow options.',
        kind: 'grid',
        dependsOn: ['vehicleTypeId'],
        paramKey: 'brandIds',
        getOptions: ({ enums, selection }) => {
          const allBrands = enums?.carBrands || [];
          const typeId = selection?.vehicleTypeId;
          if (!typeId) return allBrands;
          const ids = brandIdsForType(enums?.vehicleModels || [], typeId);
          if (ids.size === 0) return allBrands;
          return allBrands.filter((b) => ids.has(String(b?.id ?? '')));
        },
      },
      {
        enumKey: 'bodyTypes',
        initialDataKey: 'bodyType',
        title: 'Kasa Tipi / Body Type',
        description: 'Select body type.',
        kind: 'grid',
        dependsOn: ['brandId', 'vehicleTypeId'],
        paramKey: 'bodyTypes',
        visibleWhen: (ctx) => isVehicleFieldVisible(ctx, 'bodyType'),
        getOptions: (ctx) => bodyTypeOptions(ctx),
      },
      {
        enumKey: 'vehicleModels',
        initialDataKey: 'vehicleModelId',
        title: 'Choose model',
        description: 'Select model series.',
        kind: 'grid',
        dependsOn: ['brandId', 'bodyType', 'vehicleTypeId'],
        paramKey: 'vehicleModelIds',
        getOptions: ({ enums, selection }) =>
          toModelOptions(
            filterModels(enums?.vehicleModels || [], {
              brandId: selection?.brandId,
              typeId: selection?.vehicleTypeId,
              bodyType: isVehicleFieldVisible({ enums, selection }, 'bodyType') ? selection?.bodyType : undefined,
            }),
          ),
      },
      {
        enumKey: 'vehicleGenerations',
        initialDataKey: 'vehicleGenerationId',
        title: 'Kasa / Generation',
        description: 'Select model generation.',
        kind: 'grid',
        dependsOn: ['vehicleModelId'],
        paramKey: 'vehicleGenerationId',
        visibleWhen: showGenerationFields,
        getOptions: ({ enums, selection }) => toLookupOptions(generationsForModel(enums, selection?.vehicleModelId)),
      },
      {
        enumKey: 'vehicleVersions',
        initialDataKey: 'vehicleVersionId',
        title: 'Motor / Engine',
        description: 'Select engine variant.',
        kind: 'grid',
        dependsOn: ['vehicleGenerationId'],
        paramKey: 'vehicleVersionId',
        visibleWhen: showVersionFields,
        getOptions: ({ enums, selection }) =>
          toLookupOptions(versionsForGeneration(enums, selection?.vehicleGenerationId)),
      },
      {
        enumKey: 'vehicleTrims',
        initialDataKey: 'vehicleTrimId',
        title: 'Donanım / Trim',
        description: 'Select trim package (optional).',
        kind: 'grid',
        dependsOn: ['vehicleGenerationId'],
        paramKey: 'vehicleTrimId',
        optional: true,
        visibleWhen: showTrimFields,
        getOptions: ({ enums, selection }) =>
          toLookupOptions(trimsForGeneration(enums, selection?.vehicleGenerationId)),
      },
      {
        enumKey: 'colors',
        initialDataKey: 'color',
        title: 'Choose color',
        description: 'Select color.',
        kind: 'grid',
        dependsOn: ['vehicleModelId'],
        paramKey: 'colors',
        prefilter: false,
      },
    ],
  },
  filterConfig: filterConfigs.VEHICLE,
  sortOptions: [
    { value: 'year', label: 'Year' },
    { value: 'mileage', label: 'Mileage' },
    { value: 'brand', label: 'Brand' },
    { value: 'price', label: 'Price' },
    { value: 'createdAt', label: 'Date Added' },
  ],
  defaultFilters: { minYear: 1980, maxYear: new Date().getFullYear() },
};
