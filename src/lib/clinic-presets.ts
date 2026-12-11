// Pre-filled clinic profiles for one-click onboarding. Details were taken from
// public listings (Practo, Skedoc, ivyhealthcare.in) and should be reviewed
// before saving — especially fees and doctor availability.
import type { ClinicInput } from "./clinic";

export const IVY_PRESET_LABEL = "Ivy Women and Fertility Centre";

const OPEN_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const IVY_PRESET: ClinicInput = {
  name: IVY_PRESET_LABEL,
  phone: "+91 75975 96666",
  emergency_phone: "",
  email: "",
  address:
    "3rd Floor, Above Coal Spark Restaurant, Gachibowli–Miyapur Rd, Banjara Basthi, Anjaiah Nagar, Gachibowli, Hyderabad, Telangana 500084",
  map_url: "https://maps.app.goo.gl/iy6xNvqdDzBdanBs6",
  hours: [
    ...OPEN_DAYS.map((day) => ({
      day,
      open: true,
      slots: [
        { from: "10:00", to: "15:00" },
        { from: "17:00", to: "20:00" },
      ],
    })),
    { day: "Sunday", open: true, slots: [{ from: "10:00", to: "14:00" }] },
  ],
  doctors: [
    {
      name: "Dr. Bharathi Sudha A",
      specialty: "Infertility specialist, obstetrician & gynaecologist (founder)",
      days: "Mon–Sat 10:00–20:00, Sun 10:00–14:00",
      fee: "₹600",
    },
    {
      name: "Dr. Sravya Buggana",
      specialty: "Gynaecologist, infertility specialist & laparoscopic surgeon",
      days: "Mon–Sat 10:30–15:00",
      fee: "₹600",
    },
    {
      name: "Dr. Bharath Chidige",
      specialty: "Orthopaedic surgeon & pain management",
      days: "Mon–Sat 17:00–20:00, Sun 10:00–13:00",
      fee: "₹600",
    },
    {
      name: "Dr. Havisha",
      specialty: "Internal medicine & general physician",
      days: "Mon–Sat 12:00–15:00",
      fee: "₹600",
    },
    {
      name: "Dr. Harish Chandra Reddy",
      specialty: "Psychiatrist (adult & child)",
      days: "Mon–Wed, Fri–Sat 15:00–17:00",
      fee: "₹3,000",
    },
  ],
  insurance: "",
  notes:
    "Women's health and fertility centre: IVF, IUI, ICSI, PCOD/PCOS care, pregnancy and high-risk pregnancy care. Also offers orthopaedics and pain management, general medicine, and psychiatric counselling. Registered under India's ART (Regulation) Act and ICMR-listed. First floor clinic above Coal Spark Restaurant; entry from Gachibowli–Miyapur Road.",
};

export const IYASHI_PRESET_LABEL = "Iyashi Clinics";

const IYASHI_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const IYASHI_PRESET: ClinicInput = {
  name: IYASHI_PRESET_LABEL,
  phone: "+91 78429 57575",
  emergency_phone: "",
  email: "",
  address:
    "3rd Floor, Meher Elite, Plot No. 324, Near YSR Statue, 60 Feet Road, Ayyappa Society Main Rd, Mega Hills, Madhapur, Hyderabad, Telangana 500081",
  map_url: "https://maps.app.goo.gl/g3yRGnthyvs82pAD6",
  hours: [
    ...IYASHI_DAYS.map((day) => ({ day, open: true, slots: [{ from: "10:00", to: "21:00" }] })),
    { day: "Sunday", open: false, slots: [{ from: "10:00", to: "21:00" }] },
  ],
  doctors: [
    {
      name: "Dr. Chaitra Rachamalla",
      specialty:
        "Consultant gynaecologist & obstetrician, infertility specialist (Gold Medalist; MBBS, MS-OBGYN, Diploma in ART & RM, APPR London)",
      days: "Mon–Sat 10:00–21:00",
      fee: "₹800",
    },
    {
      name: "Dr. S.V.S. Yashwant",
      specialty:
        "Consultant paediatrician & neonatologist (MBBS, MD-PAEDS Niloufer, MRCPCH UK, PGPN-PRO)",
      days: "Mon–Sat 10:00–21:00",
      fee: "₹800",
    },
  ],
  insurance: "",
  notes:
    "Women & child healthcare: gynaecology, obstetrics, high-risk pregnancy, infertility/ART, newborn & neonatal care, child vaccination & immunization, growth assessment, and general paediatrics, plus wellness and surgical care. Appointments/WhatsApp: +91 76720 00735. Website: https://womenchildcare.com",
};

export const SSK_PRESET_LABEL = "SSK & Associates";

export const SSK_PRESET: ClinicInput = {
  name: SSK_PRESET_LABEL,
  phone: "+91 86396 28613",
  emergency_phone: "",
  email: "Sasumana.saikumar@gmail.com",
  address: "Kakatiya Hills, Madhapur, Hyderabad – 500081",
  map_url: "",
  hours: [
    ...IYASHI_DAYS.map((day) => ({ day, open: true, slots: [{ from: "10:00", to: "19:00" }] })),
    { day: "Sunday", open: false, slots: [{ from: "10:00", to: "19:00" }] },
  ],
  doctors: [
    {
      name: "CA Sasumana Saikumar",
      specialty:
        "Founder · Chartered Accountant — Personal & business taxation, ITR filing, GST, TDS, notices, tax planning",
      days: "Mon–Sat 10:00–19:00",
      fee: "₹500",
    },
  ],
  insurance: "",
  notes:
    "Full taxation and compliance services: ITR filing, presumptive taxation (44AD/ADA), capital gains computation, TDS returns & Form 26AS reconciliation, GST registration & returns, PAN/TAN/DSC, advance tax calculation, income tax notice representation, and tax planning.",
};

export const HANVIS_PRESET_LABEL = "Hanvi's Kondapur Dental Hospital";

const ALL_WEEK_DAYS = [...OPEN_DAYS, "Sunday"];

export const HANVIS_PRESET: ClinicInput = {
  name: HANVIS_PRESET_LABEL,
  phone: "+91 99596 39696",
  emergency_phone: "",
  email: "",
  address: "63B, sbi bank lane, Kondapur, Sri Ram Nagar, Gachibowli, Hyderabad, Telangana 500084",
  map_url:
    "https://www.google.com/maps/search/?api=1&query=Hanvi%27s+Kondapur+Dental+Hospital+Kondapur+Hyderabad+500084",
  hours: ALL_WEEK_DAYS.map((day) => ({ day, open: true, slots: [{ from: "11:00", to: "20:00" }] })),
  doctors: [
    {
      name: "Dental Specialist Team",
      specialty:
        "Painless Dentistry, Cosmetic Dentistry, Aligners, Braces, Implants, Kids & Digital Dentistry",
      days: "Mon–Sun 11:00–20:00",
      fee: "Ask clinic",
    },
  ],
  insurance: "",
  notes:
    "Hanvi's Kondapur Dental Hospital - Premier painless dentistry. Experience expert dental care specialised in anxiety-free treatments, cosmetic dentistry, aligners, braces, implants, kids dentistry, and digital dentistry. Your comfort is our priority. WhatsApp Business lists 11:00 AM - 8:00 PM daily (Google Maps / clinic board notes 10:00 AM opening — confirm exact doctor names, consultation fee, and opening time with the clinic).",
};

export const AJS_PRESET_LABEL = "AJ's Woman & Child Clinic";

export const AJS_PRESET: ClinicInput = {
  name: AJS_PRESET_LABEL,
  phone: "+91 89198 68226",
  emergency_phone: "",
  email: "jasminrath@gmail.com",
  address:
    "4th Floor, Loukya Heights, 1-55/12/M/1 A-5-B, Kondapur Main Road, Opp. Prime Legend, Masjid Banda, Gautami Enclave, Kondapur, Hyderabad, Telangana 500084",
  map_url:
    "https://www.google.com/maps/search/?api=1&query=AJ%27s+Woman+%26+Child+Clinic+Loukya+Heights+Kondapur+Hyderabad+500084",
  hours: [
    ...OPEN_DAYS.map((day) => ({ day, open: true, slots: [{ from: "09:00", to: "20:00" }] })),
    { day: "Sunday", open: false, slots: [{ from: "09:00", to: "20:00" }] },
  ],
  doctors: [
    {
      name: "Dr. Jasmin Rath",
      specialty:
        "Consultant Obstetrician & Gynaecologist, Infertility Specialist & Laparoscopic/Robotic Surgeon (MBBS, MD OBGYN, Fellowship in Laparoscopy, Advanced Certificate in Reproductive Medicine)",
      days: "Mon–Sat 09:00–20:00",
      fee: "₹700",
    },
    {
      name: "Dr. Avash Pani",
      specialty:
        "Consultant Paediatrician & Child Specialist (MBBS, MD Paediatrics, Fellowship in Pediatric Critical Care IAP)",
      days: "Mon–Sat 09:00–20:00",
      fee: "₹700",
    },
  ],
  insurance: "",
  notes:
    "Comprehensive women's & children's healthcare in Kondapur: routine & high-risk pregnancy care, antenatal monitoring, delivery planning, fertility evaluation & infertility treatment, PCOS/PCOD & menstrual/hormonal disorders, family planning, advanced laparoscopic & robotic gynaecological surgery, newborn & neonatal care, neonatal & childhood vaccinations, nebulization, childhood fever/allergy/asthma care, and growth & development monitoring. Alternate phone: +91 81868 07795. Website: https://drjasminrath.com (Website lists Mon–Sat 9:00 AM–8:00 PM; Google Maps lists 9:30 AM–9:00 PM — confirm exact doctor consultation slots and current fee with the clinic).",
};
