using Movie.Application.Dtos.Common;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Application.Common
{
    public static class PaginationHelper
    {
        public static PagedResultDto<T> ToPaged<T>(List<T> allItems, int page, int pageSize)
        {
            if (page < 1) page = 1;
            if (pageSize < 1) pageSize = 20;

            var totalCount = allItems.Count;
            var totalPages = (int)System.Math.Ceiling(totalCount / (double)pageSize);

            var items = allItems
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToList();

            return new PagedResultDto<T>(items, totalCount, page, pageSize, totalPages);
        }
    }
}
