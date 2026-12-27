// Standalone simulations and reducer tests exercise both action families.
declare const __H5__: boolean
declare const __CG__: boolean
declare const __CG_BASIC__: boolean
export const crazyGames = typeof __CG__ !== 'undefined' && __CG__
export const crazyBasic = crazyGames && __CG_BASIC__
export const growthEnabled = crazyGames ? !crazyBasic : typeof __H5__ === 'undefined' || __H5__
export const storeEnabled = !crazyGames && (typeof __H5__ === 'undefined' || !__H5__)
