import type { Category } from "../types";

const img = (id: string) => `https://ik.imagekit.io/fxkqibl4l/${id}.png`;

export const categories: Category[] = [
  {
    id: "dolma",
    title: "أسعار الدولمة",
    label: "دولمة",
    description: "أنواع الدولمة المختلفة",
    imageAlt: "دولمة عراقية مشكلة",
    image: img("D3AD99D1-9CA1-48AE-98F6-3B6A9D8DE5D0"),
    ingredients: ["أرز (العنبر)", "لحم (فريش وليس مجمد)", "بصل", "طماطم", "مقدوس", "بهارات", "محاشي (اختياري حسب الطلب)"],
    products: [
      {id:"dolma-0",name:"نفر دولمة",detail:"يكفي لشخص",price:5000,image:img("166E2ADD-DFE9-48A5-9821-0104CBDDE841")},
      {id:"dolma-1",name:"كيلو دولمة",price:8000,image:img("AFB2A967-DB49-4FC4-A28C-3203D543427F")},
      {id:"dolma-2",name:"جدر صغير",detail:"يكفي لشخصين",price:10000,image:img("8654454F-9E31-414B-AFDE-B4CE74F015CA")},
      {id:"dolma-3",name:"جدر وسط",detail:"يكفي 3 أشخاص",price:15000,image:img("BEF64745-0D87-49C4-9625-5C975570DB37")},
      {id:"dolma-4",name:"جدر كبير – حجم عائلي",detail:"يكفي 5 إلى 6 أشخاص",price:25000,image:img("3618024C-7FCB-46D7-B4F2-8B963C9B83BB")},
    ],
  },
  {
    id: "lahanah",
    title: "دولمة لهانة",
    label: "دولمة لهانة",
    description: "عرض القسم",
    imageAlt: "دولمة لهانة",
    image: img("BA131DB9-94BB-4068-A382-6CCA82599328"),
    ingredients: ["لهانة", "أرز (العنبر)", "لحم (فريش وليس مجمد)", "بصل", "طماطم", "مقدوس", "بهارات", "محاشي (اختياري حسب الطلب)"],
    products: [
      {id:"lahanah-0",name:"نفر لهانة",detail:"يكفي لشخص",price:5000,image:img("BB951FD0-C89B-44DF-90A4-BBC16453C1E4")},
      {id:"lahanah-1",name:"كيلو لهانة",price:8000,image:img("9FA34AB8-B207-4160-8663-8F254F68F638")},
      {id:"lahanah-2",name:"جدر صغير لهانة",detail:"يكفي لشخصين",price:10000,image:img("1669F3BE-F9AD-4798-8EDC-A9498B58525F")},
      {id:"lahanah-3",name:"جدر وسط لهانة",detail:"يكفي 3 أشخاص",price:15000,image:img("BC6480A6-F43E-4FA4-88A4-77E0C6AF8F7B")},
      {id:"lahanah-4",name:"جدر كبير لهانة – حجم عائلي",detail:"يكفي 5 إلى 6 أشخاص",price:25000,image:img("03ECEE53-1C72-40C1-BC24-55476E84CD36")},
    ],
  },
  {
    id: "grape",
    title: "ورق العنب – كلاسيك",
    label: "ورق عنب",
    description: "أنواع ورق العنب",
    imageAlt: "ورق عنب",
    image: img("FBE48382-445D-401C-B113-BAA60531307A"),
    ingredients: ["أرز (العنبر)", "زيت الزيتون (الأصلي)", "نعناع", "طماطم", "ليمون", "دبس الرمان", "الحموضة مع الرمان (حسب الطلب)"],
    products: [
      {id:"grape-0",name:"بوكس 10 حبات",price:5000,image:img("FEB516C4-DDC7-4990-8454-4385C5CDE2B6")},
      {id:"grape-1",name:"بوكس 15 حبة",price:8000,image:img("E5FE94F7-8CFE-4C4A-94F9-1FCB06C97E3D")},
      {id:"grape-2",name:"بوكس 20 حبة",price:10000,image:img("63A6A5B9-9A98-42D4-8EC0-BE448774D951")},
      {id:"grape-3",name:"بوكس 30 حبة",price:15000,image:img("F02E3DC5-CA51-426F-9515-D8546A0AB7A1")},
      {id:"grape-4",name:"بوكس 40 حبة",price:20000,image:img("936211A7-CD4D-4DC7-A8A3-7A61DCEDC48C")},
      {id:"grape-5",name:"بوكس 55 حبة",price:25000,image:img("936211A7-CD4D-4DC7-A8A3-7A61DCEDC48C")},
      {id:"grape-6",name:"بوكس 100 حبة",price:55000,image:img("89C49B83-2EDE-4E2C-BF40-6BE807F9499C")},
    ],
  },
  {
    id: "pastries",
    title: "أسعار الفطائر",
    label: "فطائر",
    description: "أشهى أنواع الفطائر",
    imageAlt: "فطائر",
    image: img("F0BAE711-6028-4661-8316-08A2A5C725A7"),
    products: [
      {id:"pastries-0",name:"فطائر الدجاج",detail:"5 قطع",price:3000},
      {id:"pastries-1",name:"فطائر الجبن",detail:"5 قطع",price:3000},
      {id:"pastries-2",name:"لحم بعجين",detail:"5 قطع",price:3000},
      {id:"pastries-3",name:"ميني بيتزا",detail:"5 قطع",price:3000},
      {id:"pastries-4",name:"فطائر نوتيلا",detail:"5 قطع",price:3500},
    ],
  },
  {
    id: "basbousa",
    title: "أسعار البسبوسة",
    label: "بسبوسة",
    description: "أنواع البسبوسة",
    imageAlt: "بسبوسة",
    image: img("EE7F65E7-CED1-490D-9269-3DFE8F96ADFB"),
    ingredients: ["حليب جوز الهند", "سميد", "زيت", "فانيلا"],
    products: [
      {id:"basbousa-0",name:"بسبوسة بالقشطة – قالب",price:10000},
      {id:"basbousa-1",name:"طبق بسبوسة – حجم صغير",price:1000},
    ],
  },
  {
    id: "cakes",
    title: "أسعار الكيك",
    label: "كيك",
    description: "أنواع الكيك المختلفة",
    imageAlt: "كيك",
    image: img("CE4BF778-58F8-46A4-A006-15F36668AD29"),
    ingredients: ["طحين", "بيض", "زيت", "حليب"],
    products: [
      {id:"cakes-0",name:"طبق كيك مقطع",price:3500},
      {id:"cakes-1",name:"ميني كيك بركاني",price:4000},
      {id:"cakes-2",name:"كيكة الدسباسيتو",price:5000},
      {id:"cakes-3",name:"كيك شاي – قالب",price:7000},
      {id:"cakes-4",name:"كيك اللوتس",price:13000},
      {id:"cakes-5",name:"كيك بالنوتيلا",price:13000},
    ],
  },
];

export const featuredIds = ["dolma-0", "grape-2", "pastries-0", "cakes-1", "basbousa-1"];
export const products = categories.flatMap((category) => category.products);
export const findProduct = (id: string) => products.find((product) => product.id === id);
export const money = (amount: number) => new Intl.NumberFormat("en-US").format(amount) + " د.ع";
