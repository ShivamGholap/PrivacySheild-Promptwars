// SYNTHETIC / MOCK SAMPLE DATA FOR PHASE P1 UI DEMONSTRATION ONLY.
// Real detection & golden manifest will be wired in Phase P2–P4.

export const MOCK_TEXT_SAMPLE = `[2026-11-27 09:14:22] TICKET #4091 - Customer Support Escalation
Customer: Alice@Example.com | Backup: alice@example.com
Primary Contact: +91 98765 43210 (Alt: 9876543210)
Secondary US Line: (415) 555-0132
Client IP: 192.168.1.10 | Edge IPv6: 2001:db8::1
Tax PAN: ABCPE1234F | Aadhaar: 2345 6789 0124
Payment Visa: 4111 1111 1111 1111
Decoys (should not flag): icon@2x.png, 4111 1111 1111 1112, 2345 6789 0125, 999.1.1.1`;

export const MOCK_CSV_SAMPLE = `name,email,phone,pan,aadhaar,card,ip
Alice Rao,Alice@Example.com,+91 98765 43210,ABCPE1234F,2345 6789 0124,4111 1111 1111 1111,192.168.1.10
Rohan Verma,rohan.verma@example.com,(415) 555-0132,BFDPM9876K,4987 6543 2102,5555 5555 5555 4444,10.0.0.255
Alice Rao,alice@example.com,9876543210,ABCPE1234F,2345 6789 0124,4111 1111 1111 1111,2001:db8::1`;
