using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class SeriesCategory
    {
        public Guid SeriesId { get; set; }
        public Series Series { get; set; }

        public Guid CategoryId { get; set; }
        public Category Category { get; set; }
    }
}
