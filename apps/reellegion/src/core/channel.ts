// Standalone simulations and reducer tests exercise both action families.
declare const __H5__: boolean
declare const __ITCH__: boolean
export const growthEnabled = typeof __H5__ === 'undefined' || __H5__
export const storeEnabled = typeof __H5__ === 'undefined' || (!__H5__ && !__ITCH__)
