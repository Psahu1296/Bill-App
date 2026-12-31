# One Kitchen Token per Round

The waiter carries a slip to the cook, so each Round sent to the kitchen gets its own Kitchen Token, not one per order: the cook must see only what is new. Token numbers restart daily so they stay short enough to call out. The server prices every dish from the menu; the counter sends only dish, size and quantity (custom items carry their own price). Each send has a `clientKey`, so retrying after a lost connection never cooks a Round twice.
