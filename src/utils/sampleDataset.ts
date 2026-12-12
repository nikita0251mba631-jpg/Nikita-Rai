export const SAMPLE_DATASET_FILENAME = 'sample_telecom_churn_dataset.csv';

export const SAMPLE_TELECOM_CSV = `customer_id,signup_date,age,tenure_months,plan_type,monthly_charges,total_charges,support_tickets,avg_call_minutes,autopay_enabled,contract_length,satisfaction_note,churned
CUST-1001,2023-01-15,34,28,Fiber Pro,79.50,2226.00,1,310.4,Yes,Annual,"Fast speeds and reliable connection overall",No
CUST-1002,2024-03-22,22,4,Basic Mobile,29.99,119.96,5,140.2,No,Month-to-Month,"Frequent dropped calls during evening commute",Yes
CUST-1003,2022-07-09,51,38,Fiber Max,109.00,4142.00,0,420.8,Yes,Two-Year,"Zero downtime in three years very happy",No
CUST-1004,2024-06-01,27,2,Basic Mobile,32.00,64.00,6,95.0,No,Month-to-Month,"Billing surprise on first invoice and slow support",Yes
CUST-1005,2023-05-18,43,19,fiber pro,81.00,1539.00,2,275.5,Yes,Annual,"",No
CUST-1006,2023-11-02,38,13,Standard Plus,54.50,708.50,3,198.0,No,Month-to-Month,"Okay service but competitor offered lower promo rate",Yes
CUST-1007,2021-09-30,62,48,Fiber Max,112.00,5376.00,1,512.3,Yes,Two-Year,"Great customer loyalty discount applied",No
CUST-1008,2024-02-14,29,6,Standard Plus,55.00,330.00,4,160.1,No,Month-to-Month,"Router keeps rebooting every weekend",Yes
CUST-1009,2023-08-19,46,16,Fiber Pro,79.50,1272.00,1,340.0,Yes,Annual,"Smooth installation and clear billing portal",No
CUST-1010,2024-04-05,31,3,Basic Mobile,31.50,94.50,4,110.7,No,Month-to-Month,"Poor rural coverage outside city limits",Yes
CUST-1011,2022-04-12,55,42,Fiber Max,110.00,4620.00,0,465.2,Yes,Two-Year,"Consistent gigabit upload speeds for remote work",No
CUST-1012,2023-09-25,36,15,Standard Plus,56.00,840.00,2,225.8,Yes,Annual,"Good value for family bundle",No
CUST-1013,2024-05-10,24,2,Basic Mobile,30.00,60.00,5,88.4,No,Month-to-Month,"App crashes when trying to pay bill",Yes
CUST-1014,2022-11-03,49,33,Fiber Pro,82.00,2706.00,1,390.6,Yes,Two-Year,"Technician resolved line noise promptly",No
CUST-1015,2023-03-17,41,21,standard plus,54.50,1144.50,2,260.0,Yes,Annual,"",No
CUST-1016,2024-01-08,33,8,Fiber Pro,84.00,672.00,3,210.5,No,Month-to-Month,"Price increased after introductory period",Yes
CUST-1017,2021-12-20,58,45,Fiber Max,114.00,5130.00,0,489.1,Yes,Two-Year,"Reliable service for home office",No
CUST-1018,2024-06-15,26,1,Basic Mobile,29.99,29.99,3,74.2,No,Month-to-Month,"Activation took three days",Yes
CUST-1019,2023-06-28,39,18,Fiber Pro,79.50,1431.00,1,295.0,Yes,Annual,"Happy with streaming quality",No
CUST-1020,2023-12-01,44,12,Standard Plus,55.00,660.00,2,230.4,Yes,Annual,"Billing cycle date change was easy",No
CUST-1021,2024-04-21,28,3,Fiber Pro,85.00,255.00,5,135.8,No,Month-to-Month,"Frequent packet loss during gaming",Yes
CUST-1022,2022-08-14,53,36,Fiber Max,108.00,3888.00,1,445.0,Yes,Two-Year,"Dependable connection and helpful phone agent",No
CUST-1023,2023-04-02,35,20,Standard Plus,54.50,1090.00,1,248.9,Yes,Annual,"",No
CUST-1024,2024-02-29,30,5,Basic Mobile,31.00,155.00,4,125.0,No,Month-to-Month,"Data throttling starts too early in the month",Yes
CUST-1025,2022-01-11,60,47,Fiber Max,111.00,5217.00,0,501.2,Yes,Two-Year,"Longtime subscriber with zero complaints",No
CUST-1026,2023-10-16,37,14,Fiber Pro,80.00,1120.00,2,285.3,Yes,Annual,"Satisfied with mesh WiFi add-on",No
CUST-1027,2024-05-29,25,2,Standard Plus,57.00,114.00,5,105.6,No,Month-to-Month,"Hidden equipment rental fee frustrated me",Yes
CUST-1028,2023-02-07,47,22,Fiber Pro,79.50,1749.00,1,322.1,Yes,Annual,"Great uptime for telehealth calls",No
CUST-1029,2024-03-04,32,4,Basic Mobile,29.99,119.96,3,130.5,No,Month-to-Month,"Switched due to bundle offer elsewhere",Yes
CUST-1030,2022-06-18,50,39,Fiber Max,109.00,4251.00,0,432.0,Yes,Two-Year,"Never had to call support",No
CUST-1031,2023-07-23,,17,Standard Plus,55.00,935.00,2,240.0,Yes,Annual,"Works well for everyday browsing",No
CUST-1032,2024-01-19,29,7,Fiber Pro,83.00,581.00,4,178.4,No,Month-to-Month,"Outage lasted 14 hours in my neighborhood",Yes
CUST-1033,2022-09-05,54,35,Fiber Max,112.00,3920.00,1,458.7,Yes,Two-Year,"Quick fiber repair after storm",No
CUST-1034,2023-11-28,40,13,Standard Plus,54.50,708.50,1,218.2,Yes,Annual,"",No
CUST-1035,2024-04-14,23,3,Basic Mobile,30.50,91.50,6,92.1,No,Month-to-Month,"Support chat disconnected three times",Yes
CUST-1036,2022-03-27,57,43,Fiber Max,110.00,4730.00,0,475.9,Yes,Two-Year,"Reliable speed day and night",No
CUST-1037,2023-05-09,35,19,Fiber Pro,79.50,,1,305.0,Yes,Annual,"Solid performance for two remote workers",No
CUST-1038,2024-02-02,31,6,Standard Plus,56.50,339.00,3,165.4,No,Month-to-Month,"Upload speed too slow for video backups",Yes
CUST-1039,2022-10-12,48,34,Fiber Max,109.00,3706.00,1,412.6,Yes,Two-Year,"Happy with multi-year price lock",No
CUST-1040,2023-08-30,42,16,Standard Plus,55.00,880.00,2,235.1,Yes,Annual,"Billing is straightforward",No
CUST-1041,2024-06-08,27,1,Basic Mobile,29.99,29.99,4,82.0,No,Month-to-Month,"Weak signal inside apartment building",Yes
CUST-1042,2022-05-21,52,40,Fiber Max,113.00,4520.00,0,468.3,Yes,Two-Year,"Smooth upgrade from legacy copper plan",No
CUST-1043,2023-09-11,38,15,Fiber Pro,80.00,1200.00,1,298.4,Yes,Annual,"",No
CUST-1044,2024-03-18,34,4,Standard Plus,55.50,222.00,4,152.9,No,Month-to-Month,"Promised promotional credit never appeared",Yes
CUST-1045,2021-11-09,61,49,Fiber Max,115.00,5635.00,0,520.4,Yes,Two-Year,"Excellent reliability and low latency",No
CUST-1046,2023-04-24,36,20,Standard Plus,54.50,1090.00,1,252.0,Yes,Annual,"Everything works as expected",No
CUST-1047,2024-05-03,26,2,Basic Mobile,31.00,62.00,5,99.5,No,Month-to-Month,"SIM provisioning issue on day one",Yes
CUST-1048,2022-12-16,45,32,Fiber Pro,81.00,2592.00,1,365.2,Yes,Two-Year,"Great coverage and clear voice quality",No
CUST-1049,2023-07-04,40,17,Standard Plus,55.00,935.00,2,241.8,Yes,Annual,"",No
CUST-1050,2024-01-27,32,7,Fiber Pro,84.00,588.00,3,189.0,No,Month-to-Month,"Latency spikes every evening at 8pm",Yes
CUST-1009,2023-08-19,46,16,Fiber Pro,79.50,1272.00,1,340.0,Yes,Annual,"Smooth installation and clear billing portal",No
CUST-1051,2023-02-22,42,22,Fiber Pro,79.50,1749.00,1,318.7,Yes,Annual,"Low jitter and steady download speeds",No
CUST-1052,2024-06-19,24,1,Basic Mobile,30.00,30.00,5,79.3,No,Month-to-Month,"Canceling because hotspot stopped working",Yes
CUST-1053,2022-07-29,56,37,Fiber Max,111.00,4107.00,0,451.0,Yes,Two-Year,"Best ISP in this zip code",No
CUST-1054,2023-10-05,37,14,Standard Plus,54.50,,2,228.6,Yes,Annual,"Reasonable monthly cost",No
CUST-1055,2024-04-28,28,3,Basic Mobile,32.00,96.00,4,116.2,No,Month-to-Month,"Roaming charges were unclear",Yes
CUST-1056,2022-02-14,59,46,Fiber Max,114.00,5244.00,0,492.5,Yes,Two-Year,"Very satisfied longtime customer",No
CUST-1057,2023-06-11,41,18,FIBER PRO,80.00,1440.00,1,302.9,Yes,Annual,"Fast setup and helpful technician",No
CUST-1058,2024-03-09,30,4,Standard Plus,56.00,224.00,4,148.0,No,Month-to-Month,"Frequent buffering on 4K streams",Yes
CUST-1059,2022-09-23,49,35,Fiber Max,109.00,3815.00,1,428.4,Yes,Two-Year,"No complaints after 3 years",No
CUST-1060,2023-12-19,35,12,Standard Plus,55.00,660.00,2,232.0,Yes,Annual,"Consistent billing and good support",No
`;
