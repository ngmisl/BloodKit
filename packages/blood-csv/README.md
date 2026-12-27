# @bloodkit/csv

Experimental JavaScript-backend CSV parsing and serialization. This is **not yet Blood compiled**. No streaming or schema support.

```js
import {parseCSV, stringifyCSV} from '@bloodkit/csv';
parseCSV('a,b\r\n1,2');
stringifyCSV([['a','b'],['1','2']]);
```
