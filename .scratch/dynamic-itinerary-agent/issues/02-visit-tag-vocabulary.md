# 02 - Define the visit-tag vocabulary and suggested-for/not-suggested-for

Type: grilling
Status: claimed

## Question

What is the fixed, closed enum of visit tags, and how is it realized as `suggestedFor`/`notSuggestedFor` arrays on hotels, attractions, and restaurants?
Tags are the deterministic matching source of truth. Examples already floating: `romantic`, `historic`, `nature`, `children`, `adventure`, `family`, `view`, `city`, `rooftop`, `fine-dining`, `beach`. The vocabulary must be small enough to stay deterministic yet cover the foci the demo will exercise (romantic, family with infant, nature, adventure, city).

Settle: the exact enum, how the two arrays are constrained (mutually exclusive? finite?), and how the seed data will be tagged for the demo cities.

Blocked by: (none)
