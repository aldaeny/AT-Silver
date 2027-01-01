import { formatIQD } from './lib/commerce.js';
import type { ProductVariant } from './lib/variants';
export { formatIQD };
export type Category = {id:string;name:string;slug:string;sort_order?:number;is_active?:boolean;name_en?:string|null;description_ar?:string|null;description_en?:string|null;image_url?:string|null};
export type Product = {id:string;name:string;slug:string;description:string;price_iqd:number;compare_at_iqd?:number|null;category_id:string;category?:Category;images:string[];stock_quantity:number;sku:string;weight_g?:number|null;size?:string|null;origin_verified:boolean;is_featured:boolean;is_new:boolean;is_active?:boolean;created_at?:string;img_pos?:string|null;img_zoom?:number|null;variants?:ProductVariant[]|null;cost_iqd?:number|null};
export let categories:Category[]=[
  {id:'rings',name:'الخواتم الفضية',name_en:'Silver Rings',slug:'rings'},
  {id:'necklaces',name:'السلاسل والقلائد',name_en:'Necklaces & Pendants',slug:'necklaces'},
  {id:'bracelets',name:'الأساور',name_en:'Bracelets',slug:'bracelets'},
  {id:'earrings',name:'الحلقان',name_en:'Earrings',slug:'earrings'},
  {id:'sets',name:'الأطقم الفضية',name_en:'Silver Sets',slug:'sets'},
  {id:'men',name:'الإكسسوارات الرجالية',name_en:"Men's Accessories",slug:'men'},
];
export const setStoreCategories=(list:Category[]|null|undefined)=>{
  if(Array.isArray(list)&&list.length) categories=list;
};
// Demonstration catalog. Replace prices, stock and descriptions with verified products from the admin before launch.
const hero='/at-silver-hero.png';
export const demoProducts:Product[]=[
  {id:'p1',name:'سوار موجة فضية',slug:'silver-wave-cuff',description:'سوار عريض بخطوط مموجة وملمس مصقول. يُلبس وحده أو مع ساعة.',price_iqd:89000,compare_at_iqd:null,category_id:'bracelets',images:[hero],stock_quantity:8,sku:'DEMO-BR-001',origin_verified:false,is_featured:true,is_new:true},
  {id:'p2',name:'قلادة حلقات متشابكة',slug:'interlocking-rings-pendant',description:'قلادة بسلسلة رفيعة وتعلّيقة من حلقتين متداخلتين. صور المنتج من ثلاثة زوايا.',price_iqd:112000,category_id:'necklaces',images:['/products/necklace-01.webp','/products/necklace-02.webp','/products/necklace-03.webp'],stock_quantity:5,sku:'DEMO-NE-002',origin_verified:false,is_featured:true,is_new:true},
  {id:'p5',name:'قلادة فراشة',slug:'butterfly-pendant',description:'قلادة بتعلّيقة فراشة على سلسلة رفيعة.',price_iqd:95000,category_id:'necklaces',images:['/products/necklace-23.jpg','/products/necklace-05.webp','/products/necklace-06.webp','/products/necklace-07.webp'],stock_quantity:6,sku:'DEMO-NE-005',origin_verified:false,is_featured:true,is_new:false},
  {id:'p7',name:'خاتم مدار',slug:'orbit-ring',description:'خاتم بحلقة واحدة وتصميم هندسي بسيط.',price_iqd:82000,category_id:'rings',images:['/products/ring-25.jpg'],stock_quantity:9,sku:'DEMO-RI-007',origin_verified:false,is_featured:false,is_new:false},
  {id:'p8',name:'سوار كلاسيكي',slug:'classic-cuff',description:'سوار بتصميم كلاسيكي، ضمن تصنيف الإكسسوارات الرجالية.',price_iqd:125000,category_id:'men',images:['/products/bracelet-26.jpg'],stock_quantity:2,sku:'DEMO-ME-008',origin_verified:false,is_featured:true,is_new:false},
  {id:'p9',name:'قلادة إطار دائري',slug:'round-frame-pendant',description:'قلادة بتعلّيقة دائرية على سلسلة رفيعة.',price_iqd:99000,category_id:'necklaces',images:['/products/necklace-08.webp','/products/necklace-09.webp'],stock_quantity:4,sku:'DEMO-NE-009',origin_verified:false,is_featured:true,is_new:true},
  {id:'p10',name:'قلادة حلقات ناعمة',slug:'delicate-loop-pendant',description:'قلادة بحلقات صغيرة متداخلة على سلسلة رفيعة.',price_iqd:87000,category_id:'necklaces',images:['/products/necklace-04.webp'],stock_quantity:3,sku:'DEMO-NE-010',origin_verified:false,is_featured:false,is_new:true},
  {id:'p11',name:'قلادة لمعة ناعمة',slug:'delicate-sparkle-necklace',description:'قلادة بتفاصيل صغيرة تعكس الضوء.',price_iqd:105000,category_id:'necklaces',images:['/products/necklace-10.webp','/products/necklace-11.webp','/products/necklace-12.webp'],stock_quantity:5,sku:'DEMO-NE-011',origin_verified:false,is_featured:false,is_new:true},
  {id:'p12',name:'قلادة خطوط مرصعة',slug:'pavé-line-necklace',description:'قلادة بتعلّيقة خطية بتفاصيل مرصعة.',price_iqd:118000,category_id:'necklaces',images:['/products/necklace-13.webp'],stock_quantity:2,sku:'DEMO-NE-012',origin_verified:false,is_featured:true,is_new:true},
  {id:'p13',name:'قلادة دائرية مرصعة',slug:'pavé-circle-necklace',description:'قلادة بتعلّيقة دائرية مرصعة على سلسلة رفيعة.',price_iqd:129000,category_id:'necklaces',images:['/products/necklace-22.jpg','/products/necklace-14.webp','/products/necklace-15.webp','/products/necklace-16.webp','/products/necklace-17.webp','/products/necklace-18.webp','/products/necklace-19.webp','/products/necklace-20.webp','/products/necklace-21.webp'],stock_quantity:4,sku:'DEMO-NE-013',origin_verified:false,is_featured:true,is_new:true},
  {id:'p14',name:'أقراط فيونكة مرصعة',slug:'pavé-ribbon-earrings',description:'أقراط على شكل فيونكة متشابكة بخطوط مرصعة بالكامل.',price_iqd:74000,category_id:'earrings',images:['/products/earrings-27.jpg'],stock_quantity:5,sku:'DEMO-EA-014',origin_verified:false,is_featured:true,is_new:true,img_pos:'center bottom',img_zoom:2.6},
  {id:'p15',name:'أقراط زهرة متعددة الوجوه',slug:'multi-cut-flower-earrings',description:'أقراط بزهرتين من أحجار بأوجه متعددة على غرس فضي.',price_iqd:79000,category_id:'earrings',images:['/products/earrings-28.jpg'],stock_quantity:4,sku:'DEMO-EA-015',origin_verified:false,is_featured:true,is_new:true,img_pos:'center bottom',img_zoom:2.6},
  {id:'p16',name:'أقراط عنقود أوراق',slug:'leaf-cluster-earrings',description:'أقراط بعنقود أوراق مرصعة بأحجار على شكل ورقة.',price_iqd:84000,category_id:'earrings',images:['/products/earrings-29.jpg'],stock_quantity:3,sku:'DEMO-EA-016',origin_verified:false,is_featured:false,is_new:true,img_pos:'center bottom',img_zoom:2.6},
  {id:'p17',name:'أقراط جنكة ولؤلؤة',slug:'ginkgo-pearl-earrings',description:'أقراط بورقتي جنكة مرصعتين ولؤلؤة صغيرة.',price_iqd:69000,category_id:'earrings',images:['/products/earrings-30.jpg'],stock_quantity:6,sku:'DEMO-EA-017',origin_verified:false,is_featured:false,is_new:true,img_pos:'center bottom',img_zoom:2.6},
];
export const governorates=['بغداد','البصرة','نينوى','أربيل','النجف','كربلاء','السليمانية','ذي قار','ديالى','الأنبار','بابل','كركوك','واسط','صلاح الدين','القادسية','ميسان','المثنى','دهوك'];
// يتحكم إعداد «إظهار الأسعار في المتجر» من لوحة الإدارة في إظهار الأسعار أو إخفائها.
let pricesHidden = true;
export const setPricesHidden = (hidden: boolean) => {
  pricesHidden = hidden;
};
export const pricesHiddenNow = () => pricesHidden;
export const PRICE_ON_REQUEST = 'السعر عند الطلب';
export const formatStorePrice = (value: number) => (pricesHiddenNow() ? PRICE_ON_REQUEST : formatIQD(value));
export const isStoryImage=(src?:string|null)=>Boolean(src&&src.includes('/products/highlights/'));
export const formatCount=(value:number)=>new Intl.NumberFormat('ar-IQ',{useGrouping:false}).format(value);
export const pieceCount=(value:number)=>value===0?'لا توجد قطع':value===1?'قطعة واحدة':value===2?'قطعتان':value<=10?`${formatCount(value)} قطع`:`${formatCount(value)} قطعة`;
